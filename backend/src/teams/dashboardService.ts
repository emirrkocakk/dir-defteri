import type { Db } from "../../prisma/db.js";
import { HttpError } from "../http/errors.js";
import type { TeamRole } from "./teamService.js";

/** openapi.yaml → MemberContribution (UC-07, FR-12). */
export interface MemberContribution {
  userId: string;
  name: string;
  taskCount: number;
  recordCount: number;
  averageDirPercent: number | null;
}

export interface DashboardService {
  /** Üye değilse null (404, T6); fazId ekibe ait değilse 404 fırlatır. */
  getDashboard(
    userId: string,
    teamId: string,
    phaseId?: string
  ): Promise<MemberContribution[] | null>;
}

export interface DashboardInput {
  members: { userId: string; name: string; role: TeamRole }[];
  /** Seçilen fazdaki (ya da bütün) görevlerin atamaları. */
  assignments: { taskId: string; userId: string }[];
  /** Seçilen fazdaki görevlere ait kayıtlar (her durumda). */
  records: { id: string; ownerId: string; status: string }[];
  /** recordId → DIR%; puanı olmayan kayıt haritada yoktur. */
  dirPercentByRecord: Map<string, number>;
}

/** Ortalama bir ondalığa yuvarlanır (ör. 51 ve 29 → 40; 51 ve 28 → 39,5). */
export function averageOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((total, value) => total + value, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

/**
 * FR-12: Değerlendirici hariç üye başına atanmış görev, sahip olunan kayıt ve ortalama DIR%.
 * Kayıt sayısı her durumdaki kaydı sayar; ortalamaya yalnız onaylı ve puanlı kayıtlar girer
 * (ekip kararı, 2026-12-02: panodaki ortalama beyanla tutarlı olsun). Puansız ("uygulanmaz")
 * kayıt girmez; veto edilen onaylı kaydın puanı 0'dır ve 0 olarak girer (R-20).
 */
export function buildContributions(
  input: DashboardInput
): MemberContribution[] {
  return input.members
    .filter((member) => member.role !== "evaluator")
    .map((member) => {
      const owned = input.records.filter((r) => r.ownerId === member.userId);
      const scores = owned.flatMap((r) => {
        if (r.status !== "approved") return [];
        const dirPercent = input.dirPercentByRecord.get(r.id);
        return dirPercent === undefined ? [] : [dirPercent];
      });
      return {
        userId: member.userId,
        name: member.name,
        taskCount: input.assignments.filter((a) => a.userId === member.userId)
          .length,
        recordCount: owned.length,
        averageDirPercent: averageOf(scores),
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name, "tr"));
}

export function createPrismaDashboardService(db: Db): DashboardService {
  async function loadMembers(teamId: string) {
    const memberships = await db.orm.public.Membership.select("userId", "role")
      .where({ teamId })
      .all();
    return Promise.all(
      memberships.map(async (membership) => {
        const user = await db.orm.public.User.select("name")
          .where({ id: membership.userId })
          .first();
        if (!user) throw new Error("Ekip üyeliğinin kullanıcısı bulunamadı.");
        return {
          userId: membership.userId,
          name: user.name,
          role: membership.role,
        };
      })
    );
  }

  async function loadPhaseTaskIds(teamId: string, phaseId?: string) {
    if (phaseId) {
      const phase = await db.orm.public.Phase.select("id")
        .where({ id: phaseId, teamId })
        .first();
      if (!phase) throw new HttpError(404, "NOT_FOUND", "Faz bulunamadı.");
    }
    const tasks = await db.orm.public.Task.select("id")
      .where(phaseId ? { teamId, phaseId } : { teamId })
      .all();
    return new Set(tasks.map((task) => task.id));
  }

  return {
    async getDashboard(userId, teamId, phaseId) {
      const membership = await db.orm.public.Membership.select("role")
        .where({ teamId, userId })
        .first();
      if (!membership) return null;

      const taskIds = await loadPhaseTaskIds(teamId, phaseId);
      const [members, assignments, records, scores] = await Promise.all([
        loadMembers(teamId),
        db.orm.public.TaskAssignee.select("taskId", "userId")
          .where({ teamId })
          .all(),
        db.orm.public.AiRecord.select("id", "taskId", "ownerId", "status")
          .where({ teamId })
          .all(),
        db.orm.public.Score.select("recordId", "dirPercent")
          .where({ teamId })
          .all(),
      ]);

      return buildContributions({
        members,
        assignments: assignments.filter((a) => taskIds.has(a.taskId)),
        records: records.filter((r) => taskIds.has(r.taskId)),
        dirPercentByRecord: new Map(
          scores.map((s) => [s.recordId, s.dirPercent])
        ),
      });
    },
  };
}
