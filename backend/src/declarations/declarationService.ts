import type { Db } from "../../prisma/db.js";
import { HttpError } from "../http/errors.js";
import {
  classifyPhaseRecords,
  renderMarkdownDeclaration,
  type DeclarationMember,
  type DeclarationRecord,
  type DeclarationScore,
  type DeclarationSummary,
  type DeclarationTask,
  type MarkdownExportResult,
  type PhaseDeclarationData,
} from "./declarationFormatter.js";

export interface DeclarationService {
  getSummary(
    userId: string,
    teamId: string,
    phaseId: string
  ): Promise<DeclarationSummary>;
  exportMarkdown(
    userId: string,
    teamId: string,
    phaseId: string
  ): Promise<MarkdownExportResult>;
}

function dateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string") return value.slice(0, 10);
  throw new Error("Veritabanından geçersiz faz tarihi döndü.");
}

async function loadTeamMembers(
  db: Db,
  teamId: string
): Promise<DeclarationMember[]> {
  const memberships = await db.orm.public.Membership.select("userId", "role")
    .where({ teamId })
    .all();

  return Promise.all(
    memberships.map(async (membership) => {
      const user = await db.orm.public.User.select("id", "name")
        .where({ id: membership.userId })
        .first();
      if (!user) throw new Error("Ekip üyeliğinin kullanıcısı bulunamadı.");
      return {
        userId: user.id,
        name: user.name,
        role: membership.role,
      };
    })
  );
}

async function loadScore(
  db: Db,
  recordId: string,
  teamId: string
): Promise<DeclarationScore | null> {
  const score = await db.orm.public.Score.select(
    "d",
    "i",
    "r",
    "dReason",
    "iReason",
    "rReason",
    "dirPercent",
    "vetoed"
  )
    .where({ recordId, teamId })
    .first();
  return score ?? null;
}

async function loadTaskRecords(
  db: Db,
  teamId: string,
  taskId: string,
  memberNames: Map<string, string>
): Promise<DeclarationRecord[]> {
  const rows = await db.orm.public.AiRecord.select(
    "id",
    "taskId",
    "ownerId",
    "tool",
    "toolOther",
    "purpose",
    "prompt",
    "outputSummary",
    "humanIntervention",
    "verificationEvidence",
    "status",
    "warnings"
  )
    .where({ teamId, taskId })
    .all();

  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      taskId: row.taskId,
      ownerId: row.ownerId,
      ownerName: memberNames.get(row.ownerId) ?? "Ekip Üyesi",
      tool: row.tool,
      toolOther: row.toolOther,
      purpose: row.purpose,
      prompt: row.prompt,
      outputSummary: row.outputSummary,
      humanIntervention: row.humanIntervention,
      verificationEvidence: row.verificationEvidence,
      status: row.status,
      warnings: row.warnings ?? [],
      score: await loadScore(db, row.id, teamId),
    }))
  );
}

async function loadPhaseTasks(
  db: Db,
  teamId: string,
  phaseId: string,
  memberNames: Map<string, string>
): Promise<DeclarationTask[]> {
  const rows = await db.orm.public.Task.select(
    "id",
    "title",
    "highRisk",
    "noAiUsed"
  )
    .where({ teamId, phaseId })
    .all();

  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      title: row.title,
      highRisk: row.highRisk,
      noAiUsed: row.noAiUsed,
      records: await loadTaskRecords(db, teamId, row.id, memberNames),
    }))
  );
}

/**
 * Ekip kapsamlı (ADR-003, T6) Prisma DIR beyan servisi.
 * Üye olmayan kullanıcıya 404, lider olmayan üyeye 403 döner.
 */
export function createPrismaDeclarationService(db: Db): DeclarationService {
  async function loadAuthorizedPhaseData(
    userId: string,
    teamId: string,
    phaseId: string
  ): Promise<PhaseDeclarationData> {
    const membership = await db.orm.public.Membership.select("role")
      .where({ teamId, userId })
      .first();
    if (!membership) {
      throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    }
    if (membership.role !== "lead") {
      throw new HttpError(
        403,
        "FORBIDDEN",
        "Yalnızca ekip lideri DIR beyanı dışa aktarabilir."
      );
    }

    const team = await db.orm.public.Team.select("id", "name", "course", "term")
      .where({ id: teamId })
      .first();
    if (!team) {
      throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    }

    const phase = await db.orm.public.Phase.select(
      "id",
      "number",
      "name",
      "startDate",
      "endDate"
    )
      .where({ id: phaseId, teamId })
      .first();
    if (!phase) {
      throw new HttpError(404, "NOT_FOUND", "Faz bulunamadı.");
    }

    const members = await loadTeamMembers(db, teamId);
    const memberNames = new Map(members.map((m) => [m.userId, m.name]));
    const tasks = await loadPhaseTasks(db, teamId, phaseId, memberNames);

    return {
      team,
      phase: {
        id: phase.id,
        number: phase.number,
        name: phase.name,
        startDate: dateOnly(phase.startDate),
        endDate: dateOnly(phase.endDate),
      },
      members,
      tasks,
    };
  }

  return {
    async getSummary(userId, teamId, phaseId) {
      const data = await loadAuthorizedPhaseData(userId, teamId, phaseId);
      return classifyPhaseRecords(data).summary;
    },
    async exportMarkdown(userId, teamId, phaseId) {
      const data = await loadAuthorizedPhaseData(userId, teamId, phaseId);
      return renderMarkdownDeclaration(data);
    },
  };
}
