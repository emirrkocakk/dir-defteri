import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createDb } from "../../prisma/db.js";
import { createApp } from "../app.js";
import { SESSION_COOKIE, signSession } from "../auth/session.js";
import { createPrismaUserRepository } from "../auth/userRepository.js";
import type { AppConfig } from "../config.js";
import {
  INVITE_TTL_MS,
  createPrismaInviteService,
  hashInviteToken,
  isInviteUsable,
  wouldExceedCapacity,
} from "./inviteService.js";
import { createPrismaTeamService } from "./teamService.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const SECRET = "test-anahtari-en-az-otuz-iki-karakter-uzunlukta";
const CONFIG: AppConfig = {
  jwtSecret: SECRET,
  secureCookies: false,
  trustProxy: false,
};
const DAY_MS = 24 * 60 * 60 * 1000;

describe("Davet kuralları (birim)", () => {
  const now = new Date("2026-12-02T12:00:00.000Z");

  it("TC-29: süre sınırı — bitişe 1 ms kala geçerli, tam bitişte ve kullanılmışsa geçersiz", () => {
    const at = (ms: number) => new Date(now.getTime() + ms);
    expect(isInviteUsable({ usedAt: null, expiresAt: at(1) }, now)).toBe(true);
    expect(isInviteUsable({ usedAt: null, expiresAt: at(0) }, now)).toBe(false);
    expect(isInviteUsable({ usedAt: null, expiresAt: at(-1) }, now)).toBe(
      false
    );
    expect(
      isInviteUsable({ usedAt: at(-DAY_MS), expiresAt: at(DAY_MS) }, now)
    ).toBe(false);
  });

  it("TC-30: kapasite — üye daveti max'ta reddedilir, değerlendirici sayılmaz (R-16)", () => {
    expect(wouldExceedCapacity("member", 6, 7)).toBe(false);
    expect(wouldExceedCapacity("member", 7, 7)).toBe(true);
    expect(wouldExceedCapacity("evaluator", 7, 7)).toBe(false);
  });

  it("token özeti deterministik SHA-256 (64 hex) ve token'ın kendisi değil", () => {
    const hash = hashInviteToken("ornek-token");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashInviteToken("ornek-token"));
    expect(hash).not.toContain("ornek-token");
  });
});

describe.runIf(TEST_DATABASE_URL)("Davet uçları (test DB)", () => {
  const db = createDb(TEST_DATABASE_URL ?? "postgresql://atlandi");
  const users = createPrismaUserRepository(db);
  const teams = createPrismaTeamService(db);
  const appAt = (clock?: () => Date) =>
    createApp({
      config: CONFIG,
      users,
      teams,
      invites: createPrismaInviteService(db, clock),
      validateResponses: true,
    });
  const app = appAt();
  const createdUserIds: string[] = [];
  const createdTeamIds: string[] = [];

  afterAll(async () => {
    for (const teamId of createdTeamIds) {
      await db.orm.public.Team.where((team) => team.id.eq(teamId)).delete();
    }
    for (const userId of createdUserIds) {
      await db.orm.public.User.where((user) => user.id.eq(userId)).delete();
    }
    await db.close();
  });

  async function createUser(name: string) {
    const user = await users.create({
      name,
      email: `invite-test-${randomUUID()}@ornek.edu.tr`,
      passwordHash: "test-parola-ozeti",
    });
    createdUserIds.push(user.id);
    return user;
  }

  const cookieFor = (userId: string) =>
    `${SESSION_COOKIE}=${signSession(userId, SECRET)}`;

  async function createTeam(
    leadId: string,
    sizes: { minMembers?: number; maxMembers?: number } = {}
  ) {
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", cookieFor(leadId))
      .send({
        name: "Davet ekibi",
        course: "Test dersi",
        term: "2026 Güz",
        ...sizes,
      })
      .expect(201);
    createdTeamIds.push(response.body.id);
    return response.body as { id: string };
  }

  async function invite(
    leadId: string,
    teamId: string,
    role: "member" | "evaluator" = "member",
    target = app
  ): Promise<string> {
    const response = await request(target)
      .post(`/api/teams/${teamId}/invites`)
      .set("Cookie", cookieFor(leadId))
      .send({ role })
      .expect(201);
    return response.body.token;
  }

  const accept = (userId: string, token: string, target = app) =>
    request(target)
      .post(`/api/invites/${encodeURIComponent(token)}/accept`)
      .set("Cookie", cookieFor(userId));

  it("TC-26: lider davet üretir; token 43 karakter, son geçerlilik tam 7 gün sonra, DB'de yalnız özet var", async () => {
    const lead = await createUser("Davet Lideri");
    const team = await createTeam(lead.id);
    const fixed = new Date("2026-12-02T12:00:00.000Z");

    const response = await request(appAt(() => fixed))
      .post(`/api/teams/${team.id}/invites`)
      .set("Cookie", cookieFor(lead.id))
      .send({ role: "evaluator" })
      .expect(201);

    expect(response.body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(response.body.expiresAt).toBe("2026-12-09T12:00:00.000Z");
    const stored = await db.orm.public.Invite.select("tokenHash", "role")
      .where({ teamId: team.id })
      .all();
    expect(stored).toEqual([
      { tokenHash: hashInviteToken(response.body.token), role: "evaluator" },
    ]);
  });

  it("TC-27: lider olmayan üye davet üretemez (403), başka ekibin kullanıcısı 404 alır (T6)", async () => {
    const lead = await createUser("Lider");
    const member = await createUser("Üye");
    const outsider = await createUser("Yabancı");
    const team = await createTeam(lead.id);
    await accept(member.id, await invite(lead.id, team.id)).expect(200);

    const forbidden = await request(app)
      .post(`/api/teams/${team.id}/invites`)
      .set("Cookie", cookieFor(member.id))
      .send({ role: "member" })
      .expect(403);
    expect(forbidden.body.code).toBe("FORBIDDEN");

    const hidden = await request(app)
      .post(`/api/teams/${team.id}/invites`)
      .set("Cookie", cookieFor(outsider.id))
      .send({ role: "member" })
      .expect(404);
    expect(hidden.body.code).toBe("NOT_FOUND");
  });

  it("TC-28: davetle katılan kullanıcı davetteki rolü alır; aynı bağlantı ikinci kez 410", async () => {
    const lead = await createUser("Lider");
    const evaluator = await createUser("Değerlendirici");
    const other = await createUser("İkinci kişi");
    const team = await createTeam(lead.id);
    const token = await invite(lead.id, team.id, "evaluator");

    const joined = await accept(evaluator.id, token).expect(200);
    expect(joined.body.id).toBe(team.id);
    expect(joined.body.members).toContainEqual({
      userId: evaluator.id,
      name: evaluator.name,
      role: "evaluator",
    });

    const reused = await accept(other.id, token).expect(410);
    expect(reused.body.code).toBe("INVITE_EXPIRED");
  });

  it("TC-03: 8 gün önce üretilmiş bağlantı reddedilir (410 INVITE_EXPIRED), kullanıcı ekibe girmez", async () => {
    const lead = await createUser("Lider");
    const late = await createUser("Geç kalan");
    const team = await createTeam(lead.id);
    const created = new Date("2026-11-20T09:00:00.000Z");
    const token = await invite(
      lead.id,
      team.id,
      "member",
      appAt(() => created)
    );

    const eightDaysLater = new Date(created.getTime() + 8 * DAY_MS);
    const response = await accept(
      late.id,
      token,
      appAt(() => eightDaysLater)
    ).expect(410);
    expect(response.body.code).toBe("INVITE_EXPIRED");

    const membership = await db.orm.public.Membership.select("role")
      .where({ teamId: team.id, userId: late.id })
      .first();
    expect(membership).toBeNull();
  });

  it("TC-03 sınırı: 7. günün son milisaniyesinde geçerli, tam 7 günde süresi dolmuş", async () => {
    const lead = await createUser("Lider");
    const a = await createUser("Kişi A");
    const b = await createUser("Kişi B");
    const team = await createTeam(lead.id);
    const created = new Date("2026-11-20T09:00:00.000Z");
    const tokenA = await invite(
      lead.id,
      team.id,
      "member",
      appAt(() => created)
    );
    const tokenB = await invite(
      lead.id,
      team.id,
      "member",
      appAt(() => created)
    );

    const justBefore = new Date(created.getTime() + INVITE_TTL_MS - 1);
    const exactly = new Date(created.getTime() + INVITE_TTL_MS);
    await accept(
      a.id,
      tokenA,
      appAt(() => justBefore)
    ).expect(200);
    await accept(
      b.id,
      tokenB,
      appAt(() => exactly)
    ).expect(410);
  });

  it("TC-23: 5 kişilik ekip uyarısız; max dolunca üye 409 TEAM_FULL, değerlendirici yine katılır (R-16)", async () => {
    const lead = await createUser("Lider");
    const team = await createTeam(lead.id, { minMembers: 5, maxMembers: 5 });
    let last: request.Response | undefined;
    for (let i = 1; i <= 4; i += 1) {
      const member = await createUser(`Üye ${i}`);
      last = await accept(member.id, await invite(lead.id, team.id)).expect(
        200
      );
    }
    expect(last?.body.warnings).toEqual([]);

    const sixth = await createUser("Altıncı üye");
    const full = await accept(sixth.id, await invite(lead.id, team.id)).expect(
      409
    );
    expect(full.body.code).toBe("TEAM_FULL");

    const evaluator = await createUser("Değerlendirici");
    const joined = await accept(
      evaluator.id,
      await invite(lead.id, team.id, "evaluator")
    ).expect(200);
    expect(joined.body.members).toHaveLength(6);
    expect(joined.body.warnings).toEqual([]);
  });

  it("TC-31: zaten üye olan kullanıcı 409 ALREADY_MEMBER alır, davet harcanmaz", async () => {
    const lead = await createUser("Lider");
    const newcomer = await createUser("Yeni gelen");
    const team = await createTeam(lead.id);
    const token = await invite(lead.id, team.id);

    const again = await accept(lead.id, token).expect(409);
    expect(again.body.code).toBe("ALREADY_MEMBER");
    await accept(newcomer.id, token).expect(200);
  });

  it("TC-32: bilinmeyen token 404, oturumsuz istek 401", async () => {
    const user = await createUser("Kullanıcı");
    const unknown = await accept(user.id, "bilinmeyen-token").expect(404);
    expect(unknown.body.code).toBe("NOT_FOUND");

    await request(app).post("/api/invites/herhangi/accept").expect(401);
  });

  /**
   * Katılımları iki ayrı istemciyle (= iki ayrı veritabanı bağlantısı) aynı anda yürütür. HTTP
   * üzerinden gönderilen istekler yerelde fiilen sıraya giriyor ve yarışı göstermiyor.
   */
  async function acceptConcurrently(
    attempts: [userId: string, token: string][]
  ) {
    const clients = attempts.map(() => createDb(TEST_DATABASE_URL ?? ""));
    try {
      const results = await Promise.allSettled(
        attempts.map(([userId, token], index) =>
          createPrismaInviteService(clients[index]!).acceptInvite(userId, token)
        )
      );
      return results
        .map((r) => {
          if (r.status === "fulfilled") return "joined";
          const error = r.reason as {
            status?: number;
            code?: string;
            message: string;
          };
          return `${error.status ?? 500} ${error.code ?? error.message}`;
        })
        .sort();
    } finally {
      await Promise.all(clients.map((client) => client.close()));
    }
  }

  it("TC-33: aynı bağlantıyla eşzamanlı iki katılımdan yalnız biri başarılı (tek kullanımlık)", async () => {
    const lead = await createUser("Lider");
    const first = await createUser("Birinci");
    const second = await createUser("İkinci");
    const team = await createTeam(lead.id);
    const token = await invite(lead.id, team.id);

    expect(
      await acceptConcurrently([
        [first.id, token],
        [second.id, token],
      ])
    ).toEqual(["410 INVITE_EXPIRED", "joined"]);
  });

  // #49 incelemesi (Onur): üyelik kontrolü ekip kilidinden önceyken ikinci istek birincil anahtar
  // ihlaliyle 500 dönebiliyordu.
  it("TC-33b: aynı kullanıcı iki farklı davetle eşzamanlı katılırsa biri katılır, diğeri 409 ALREADY_MEMBER (500 değil)", async () => {
    const lead = await createUser("Lider");
    const user = await createUser("Çift davetli");
    const team = await createTeam(lead.id);
    const tokenA = await invite(lead.id, team.id);
    const tokenB = await invite(lead.id, team.id);

    expect(
      await acceptConcurrently([
        [user.id, tokenA],
        [user.id, tokenB],
      ])
    ).toEqual(["409 ALREADY_MEMBER", "joined"]);
  });
});
