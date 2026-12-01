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

function isoString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return "";
}

async function loadTeamMembers(
  db: Db,
  teamId: string
): Promise<DeclarationMember[]> {
  const memberships = await db.orm.public.Membership.select("userId", "role")
    .where({ teamId })
    .all();
  if (memberships.length === 0) return [];

  const userIds = memberships.map((m) => m.userId);
  const users = await db.orm.public.User.select("id", "name")
    .where((u) => u.id.in(userIds))
    .all();
  const userMap = new Map(users.map((u) => [u.id, u.name]));

  return memberships.map((membership) => {
    const name = userMap.get(membership.userId);
    if (!name) throw new Error("Ekip üyeliğinin kullanıcısı bulunamadı.");
    return {
      userId: membership.userId,
      name,
      role: membership.role,
    };
  });
}

async function loadScoresByRecordId(
  db: Db,
  teamId: string
): Promise<Map<string, DeclarationScore>> {
  const rows = await db.orm.public.Score.select(
    "recordId",
    "d",
    "i",
    "r",
    "dReason",
    "iReason",
    "rReason",
    "dirPercent",
    "vetoed"
  )
    .where({ teamId })
    .all();

  return new Map(
    rows.map((row) => [
      row.recordId,
      {
        d: row.d,
        i: row.i,
        r: row.r,
        dReason: row.dReason,
        iReason: row.iReason,
        rReason: row.rReason,
        dirPercent: row.dirPercent,
        vetoed: row.vetoed,
      },
    ])
  );
}

async function loadPhaseTasks(
  db: Db,
  teamId: string,
  phaseId: string,
  memberNames: Map<string, string>
): Promise<DeclarationTask[]> {
  const taskRows = await db.orm.public.Task.select(
    "id",
    "title",
    "highRisk",
    "noAiUsed",
    "createdAt"
  )
    .where({ teamId, phaseId })
    .all();
  if (taskRows.length === 0) return [];

  const taskIds = new Set(taskRows.map((t) => t.id));
  const [recordRows, scoresByRecordId] = await Promise.all([
    db.orm.public.AiRecord.select(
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
      "warnings",
      "createdAt"
    )
      .where({ teamId })
      .all(),
    loadScoresByRecordId(db, teamId),
  ]);

  const recordsByTaskId = new Map<string, DeclarationRecord[]>();
  for (const row of recordRows) {
    if (!taskIds.has(row.taskId)) continue;
    const list = recordsByTaskId.get(row.taskId) ?? [];
    list.push({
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
      score: scoresByRecordId.get(row.id) ?? null,
      createdAt: isoString(row.createdAt),
    });
    recordsByTaskId.set(row.taskId, list);
  }

  return taskRows.map((row) => ({
    id: row.id,
    title: row.title,
    highRisk: row.highRisk,
    noAiUsed: row.noAiUsed,
    createdAt: isoString(row.createdAt),
    records: recordsByTaskId.get(row.id) ?? [],
  }));
}

/**
 * Ekip kapsamlı (ADR-003, T6) Prisma DIR beyan servisi.
 * Üye olmayan kullanıcıya 404, lider olmayan üyeye 403 döner.
 * Toplu sorgularla N+1 engellenir; sıralama formatter'da deterministik yapılır.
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

    const [team, phase] = await Promise.all([
      db.orm.public.Team.select("id", "name", "course", "term")
        .where({ id: teamId })
        .first(),
      db.orm.public.Phase.select(
        "id",
        "number",
        "name",
        "startDate",
        "endDate"
      )
        .where({ id: phaseId, teamId })
        .first(),
    ]);
    if (!team) {
      throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    }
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
