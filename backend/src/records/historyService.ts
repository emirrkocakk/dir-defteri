import type { Db } from "../../prisma/db.js";

export type HistoryAction =
  | "created"
  | "updated"
  | "scored"
  | "submitted"
  | "approved"
  | "changes_requested"
  | "approval_reset";

/** openapi.yaml → HistoryEntry (FR-14, T5). IP adresi tutulmaz (NFR-07). */
export interface HistoryEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: HistoryAction;
  changes?: Record<string, { from?: unknown; to?: unknown }>;
  createdAt: string;
}

export interface HistoryService {
  /** Kayıt yoksa ya da kullanıcı kaydın ekibinde değilse null (404, T6). */
  getHistory(userId: string, recordId: string): Promise<HistoryEntry[] | null>;
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return new Date(value).toISOString();
  throw new Error("Veritabanından geçersiz denetim tarihi döndü.");
}

function isChangeMap(value: unknown): value is HistoryEntry["changes"] {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * FR-14: kaydın denetim geçmişi, eskiden yeniye (aynı anda yazılanlar uuid7 sırasıyla).
 * Ekip üyeleri ve Değerlendiriciler görebilir; başka ekibin kaydı 404.
 */
export function createPrismaHistoryService(db: Db): HistoryService {
  async function actorNames(actorIds: string[]) {
    const unique = [...new Set(actorIds)];
    const users = await Promise.all(
      unique.map((id) =>
        db.orm.public.User.select("id", "name").where({ id }).first()
      )
    );
    return new Map(
      users.flatMap((user) => (user ? [[user.id, user.name] as const] : []))
    );
  }

  return {
    async getHistory(userId, recordId) {
      const record = await db.orm.public.AiRecord.select("id", "teamId")
        .where({ id: recordId })
        .first();
      if (!record) return null;
      const membership = await db.orm.public.Membership.select("role")
        .where({ teamId: record.teamId, userId })
        .first();
      if (!membership) return null;

      const logs = await db.orm.public.AuditLog.select(
        "id",
        "actorId",
        "action",
        "changes",
        "createdAt"
      )
        .where({ recordId: record.id, teamId: record.teamId })
        .orderBy([(log) => log.createdAt.asc(), (log) => log.id.asc()])
        .all();
      const names = await actorNames(logs.map((log) => log.actorId));

      return logs.map((log) => ({
        id: log.id,
        actorId: log.actorId,
        actorName: names.get(log.actorId) ?? "Eski üye",
        action: log.action,
        ...(isChangeMap(log.changes) ? { changes: log.changes } : {}),
        createdAt: toIso(log.createdAt),
      }));
    },
  };
}
