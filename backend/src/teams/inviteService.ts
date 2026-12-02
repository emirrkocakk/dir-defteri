import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../../prisma/db.js";
import { HttpError } from "../http/errors.js";

/** Davet bağlantısının geçerlilik süresi (FR-02: 7 gün). */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** 256 bit rastgele değer; base64url ile 43 karakter (kontrat sınırı 200). */
const TOKEN_BYTES = 32;

export type InviteRole = "member" | "evaluator";

export interface CreatedInvite {
  token: string;
  expiresAt: string;
}

/**
 * Davet bağlantısı üretme ve kabul etme (UC-01, UC-08, FR-02, FR-13, R-09, R-16).
 * Veritabanında yalnız token'ın SHA-256 özeti tutulur; düz token yalnız lidere bir kez döner.
 */
export interface InviteService {
  createInvite(
    userId: string,
    teamId: string,
    role: InviteRole
  ): Promise<CreatedInvite>;
  /** Katılınan ekibin kimliğini döner; ekip ayrıntısını çağıran okur. */
  acceptInvite(userId: string, token: string): Promise<string>;
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isInviteUsable(
  invite: { usedAt: Date | null; expiresAt: Date },
  now: Date
): boolean {
  return invite.usedAt === null && invite.expiresAt.getTime() > now.getTime();
}

/** R-16: Değerlendiriciler üye sayısına girmez; yalnız `member` daveti kapasiteye takılır. */
export function wouldExceedCapacity(
  role: InviteRole,
  countedMembers: number,
  maxMembers: number
): boolean {
  return role === "member" && countedMembers >= maxMembers;
}

const NOT_FOUND = () => new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
const INVITE_INVALID = () =>
  new HttpError(404, "NOT_FOUND", "Davet bağlantısı geçersiz.");

export function createPrismaInviteService(
  db: Db,
  now: () => Date = () => new Date()
): InviteService {
  async function requireLead(userId: string, teamId: string) {
    const membership = await db.orm.public.Membership.select("role")
      .where({ teamId, userId })
      .first();
    if (!membership) throw NOT_FOUND();
    if (membership.role !== "lead")
      throw new HttpError(
        403,
        "FORBIDDEN",
        "Davet bağlantısını yalnız ekip lideri oluşturabilir."
      );
  }

  type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

  async function assertCanJoin(
    tx: Tx,
    userId: string,
    invite: { teamId: string; role: InviteRole }
  ) {
    // Önce ekip satırı kilitlenir, üyelikler kilitten SONRA okunur: aynı ekibe eşzamanlı katılımlar
    // sıraya girer; böylece kapasite aşılmaz ve aynı kullanıcının iki farklı davetle eşzamanlı
    // katılması birincil anahtar ihlaline (500) değil 409 ALREADY_MEMBER'a düşer.
    const team = await tx.orm.public.Team.select("maxMembers")
      .where({ id: invite.teamId })
      .forUpdate()
      .first();
    if (!team) throw INVITE_INVALID();
    const memberships = await tx.orm.public.Membership.select("userId", "role")
      .where({ teamId: invite.teamId })
      .all();
    if (memberships.some((m) => m.userId === userId))
      throw new HttpError(409, "ALREADY_MEMBER", "Zaten bu ekiptesiniz.");

    const counted = memberships.filter((m) => m.role !== "evaluator").length;
    if (wouldExceedCapacity(invite.role, counted, team.maxMembers))
      throw new HttpError(
        409,
        "TEAM_FULL",
        `Ekip dolu: en fazla ${team.maxMembers} üye olabilir.`
      );
  }

  return {
    async createInvite(userId, teamId, role) {
      await requireLead(userId, teamId);
      const token = randomBytes(TOKEN_BYTES).toString("base64url");
      const expiresAt = new Date(now().getTime() + INVITE_TTL_MS);
      await db.orm.public.Invite.create({
        teamId,
        createdById: userId,
        role,
        tokenHash: hashInviteToken(token),
        expiresAt,
      });
      return { token, expiresAt: expiresAt.toISOString() };
    },

    async acceptInvite(userId, token) {
      const tokenHash = hashInviteToken(token);
      return db.transaction(async (tx) => {
        // Davet satırı kilitlenir: aynı token iki kez kullanılamaz (tek kullanımlık).
        const invite = await tx.orm.public.Invite.select(
          "id",
          "teamId",
          "role",
          "expiresAt",
          "usedAt"
        )
          .where({ tokenHash })
          .forUpdate()
          .first();
        if (!invite) throw INVITE_INVALID();
        if (!isInviteUsable(invite, now()))
          throw new HttpError(
            410,
            "INVITE_EXPIRED",
            "Davet bağlantısının süresi dolmuş ya da daha önce kullanılmış."
          );

        await assertCanJoin(tx, userId, invite);
        await tx.orm.public.Membership.create({
          teamId: invite.teamId,
          userId,
          role: invite.role,
        });
        await tx.orm.public.Invite.where({ id: invite.id }).update({
          usedAt: now(),
        });
        return invite.teamId;
      });
    },
  };
}
