import type { Db } from "../../prisma/db.js";
import { calculateDirScore } from "../dir.js";
import { HttpError } from "../http/errors.js";
import type { TeamRole } from "../teams/teamService.js";

export type AiTool = "claude" | "chatgpt" | "copilot" | "gemini" | "other";
export type RecordWarning =
  | "PASSIVE_DELEGATION"
  | "SECRET_PATTERN"
  | "VETO_LOW_REVIEW"
  | "VETO_PRIVACY"
  | "APPROVAL_RESET";

export interface CreateAiRecordInput {
  tool: AiTool;
  toolOther?: string;
  purpose: string;
  prompt: string;
  outputSummary: string;
  humanIntervention: string;
  verificationEvidence: string;
  acknowledgeSecretWarning?: boolean;
}

export type UpdateAiRecordInput = Partial<CreateAiRecordInput>;

export interface ScoreAiRecordInput {
  d: number;
  i: number;
  r: number;
  dReason: string;
  iReason: string;
  rReason: string;
}

export interface ReviewAiRecordInput {
  decision: "approve" | "request_changes";
  comment?: string;
}

export interface AiRecordScore {
  d: number;
  i: number;
  r: number;
  dReason: string;
  iReason: string;
  rReason: string;
  dirPercent: number;
  band: "0-10" | "11-35" | "36-60" | "61-100";
  vetoed: boolean;
}

export interface AiRecordDetails {
  id: string;
  taskId: string;
  ownerId: string;
  ownerName: string;
  status: "draft" | "pending_review" | "approved" | "changes_requested";
  tool: AiTool;
  toolOther?: string;
  purpose: string;
  prompt: string;
  outputSummary: string;
  humanIntervention: string;
  verificationEvidence: string;
  score: AiRecordScore | null;
  reviewerId: string | null;
  reviewComment: string | null;
  warnings: RecordWarning[];
  createdAt: string;
  updatedAt: string;
}

export interface AiRecordService {
  createRecord(
    userId: string,
    taskId: string,
    input: CreateAiRecordInput
  ): Promise<AiRecordDetails>;
  listTaskRecords(
    userId: string,
    taskId: string
  ): Promise<AiRecordDetails[] | null>;
  getRecord(userId: string, recordId: string): Promise<AiRecordDetails | null>;
  updateRecord(
    userId: string,
    recordId: string,
    input: UpdateAiRecordInput
  ): Promise<AiRecordDetails>;
  scoreRecord(
    userId: string,
    recordId: string,
    input: ScoreAiRecordInput
  ): Promise<AiRecordDetails>;
  submitRecord(userId: string, recordId: string): Promise<AiRecordDetails>;
  reviewRecord(
    userId: string,
    recordId: string,
    input: ReviewAiRecordInput
  ): Promise<AiRecordDetails>;
  getReviewQueue(
    userId: string,
    teamId: string
  ): Promise<AiRecordDetails[] | null>;
}

const RECORD_FIELDS = [
  "id",
  "taskId",
  "teamId",
  "ownerId",
  "reviewerId",
  "tool",
  "toolOther",
  "purpose",
  "prompt",
  "outputSummary",
  "humanIntervention",
  "verificationEvidence",
  "status",
  "privacyVeto",
  "warnings",
  "reviewComment",
  "createdAt",
  "updatedAt",
] as const;

const SCORE_FIELDS = [
  "d",
  "i",
  "r",
  "dReason",
  "iReason",
  "rReason",
  "dirPercent",
  "vetoed",
] as const;

interface RecordRow {
  id: string;
  taskId: string;
  teamId: string;
  ownerId: string;
  reviewerId: string | null;
  tool: AiTool;
  toolOther: string | null;
  purpose: string;
  prompt: string;
  outputSummary: string;
  humanIntervention: string;
  verificationEvidence: string;
  status: AiRecordDetails["status"];
  privacyVeto: boolean;
  warnings: string[];
  reviewComment: string | null;
  createdAt: unknown;
  updatedAt: unknown;
}

type ScoreRow = Omit<AiRecordScore, "band">;

type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
type AuditChanges = Record<string, { from: JsonValue; to: JsonValue }>;

interface TaskRow {
  id: string;
  teamId: string;
  highRisk: boolean;
  noAiUsed: boolean;
}

const NOT_FOUND = () => new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");

const SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{8,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

const TEXT_FIELDS = [
  "purpose",
  "prompt",
  "outputSummary",
  "humanIntervention",
  "verificationEvidence",
  "dReason",
  "iReason",
  "rReason",
  "reviewComment",
] as const;

function isRecordWarning(value: string): value is RecordWarning {
  return [
    "PASSIVE_DELEGATION",
    "SECRET_PATTERN",
    "VETO_LOW_REVIEW",
    "VETO_PRIVACY",
    "APPROVAL_RESET",
  ].includes(value);
}

function warningsOf(values: string[]): RecordWarning[] {
  return values.map((value) => {
    if (!isRecordWarning(value))
      throw new Error(
        `Veritabanından bilinmeyen kayıt uyarısı döndü: ${value}`
      );
    return value;
  });
}

function dateTime(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  throw new Error("Veritabanından geçersiz zaman damgası döndü.");
}

function containsSecret(value: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(value));
}

function textFieldsOf(
  input: Pick<
    CreateAiRecordInput,
    | "purpose"
    | "prompt"
    | "outputSummary"
    | "humanIntervention"
    | "verificationEvidence"
  >
): string[] {
  return [
    input.purpose,
    input.prompt,
    input.outputSummary,
    input.humanIntervention,
    input.verificationEvidence,
  ];
}

function secretFieldsOf(input: Record<string, string>): string[] {
  return Object.entries(input)
    .filter(([, value]) => containsSecret(value))
    .map(([field]) => field);
}

function auditValue(value: unknown, field: string): JsonValue {
  if (TEXT_FIELDS.includes(field as (typeof TEXT_FIELDS)[number])) {
    if (value === null) return null;
    return value === "" ? "" : "[redacted]";
  }
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return value;
  return String(value);
}

function auditChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>
): AuditChanges {
  const changes: AuditChanges = {};
  for (const [field, value] of Object.entries(after)) {
    const previous = before[field];
    if (previous !== value) {
      changes[field] = {
        from: auditValue(previous, field),
        to: auditValue(value, field),
      };
    }
  }
  return changes;
}

function updatedTextFields(
  record: RecordRow,
  input: UpdateAiRecordInput
): Pick<
  CreateAiRecordInput,
  | "purpose"
  | "prompt"
  | "outputSummary"
  | "humanIntervention"
  | "verificationEvidence"
> {
  return {
    purpose: input.purpose ?? record.purpose,
    prompt: input.prompt ?? record.prompt,
    outputSummary: input.outputSummary ?? record.outputSummary,
    humanIntervention: input.humanIntervention ?? record.humanIntervention,
    verificationEvidence:
      input.verificationEvidence ?? record.verificationEvidence,
  };
}

function updatedWarnings(
  record: RecordRow,
  humanIntervention: string,
  hasSecret: boolean,
  resetsApproval: boolean
): RecordWarning[] {
  const warnings = new Set(warningsOf(record.warnings));
  warnings.delete("PASSIVE_DELEGATION");
  warnings.delete("SECRET_PATTERN");
  if (!humanIntervention.trim()) warnings.add("PASSIVE_DELEGATION");
  if (hasSecret) warnings.add("SECRET_PATTERN");
  if (resetsApproval) warnings.add("APPROVAL_RESET");
  return [...warnings];
}

function buildUpdatePlan(record: RecordRow, input: UpdateAiRecordInput) {
  const next = updatedTextFields(record, input);
  const hasSecret = textFieldsOf(next).some(containsSecret);
  const tool = input.tool ?? record.tool;
  const toolOther =
    tool === "other" ? (input.toolOther ?? record.toolOther) : null;
  const resetsApproval = record.status === "approved";
  const status = resetsApproval ? "pending_review" : record.status;
  const data = {
    tool,
    toolOther,
    ...next,
    privacyVeto: record.privacyVeto || hasSecret,
    warnings: updatedWarnings(
      record,
      next.humanIntervention,
      hasSecret,
      resetsApproval
    ),
    status,
    ...(resetsApproval ? { reviewerId: null, reviewComment: null } : {}),
  };
  const before = {
    tool: record.tool,
    toolOther: record.toolOther,
    purpose: record.purpose,
    prompt: record.prompt,
    outputSummary: record.outputSummary,
    humanIntervention: record.humanIntervention,
    verificationEvidence: record.verificationEvidence,
    status: record.status,
  };
  const after = {
    tool,
    toolOther,
    ...next,
    status,
  };
  return {
    data,
    changes: auditChanges(before, after),
    hasSecret,
    resetsApproval,
  };
}

export function createPrismaAiRecordService(db: Db): AiRecordService {
  async function roleIn(
    userId: string,
    teamId: string
  ): Promise<TeamRole | null> {
    const membership = await db.orm.public.Membership.select("role")
      .where({ teamId, userId })
      .first();
    return membership?.role ?? null;
  }

  async function findTask(taskId: string): Promise<TaskRow | null> {
    return (await db.orm.public.Task.select(
      "id",
      "teamId",
      "highRisk",
      "noAiUsed"
    )
      .where({ id: taskId })
      .first()) as TaskRow | null;
  }

  async function findRecord(recordId: string): Promise<RecordRow | null> {
    return (await db.orm.public.AiRecord.select(...RECORD_FIELDS)
      .where({ id: recordId })
      .first()) as RecordRow | null;
  }

  async function toDetails(row: RecordRow): Promise<AiRecordDetails> {
    const [owner, storedScore, task] = await Promise.all([
      db.orm.public.User.select("name").where({ id: row.ownerId }).first(),
      db.orm.public.Score.select(...SCORE_FIELDS)
        .where({ recordId: row.id })
        .first(),
      findTask(row.taskId),
    ]);
    if (!owner || !task)
      throw new Error("YZ kaydının sahibi veya görevi bulunamadı.");

    let score: AiRecordScore | null = null;
    if (storedScore) {
      const scoreRow = storedScore as ScoreRow;
      const result = calculateDirScore({
        d: scoreRow.d,
        i: scoreRow.i,
        r: scoreRow.r,
        highRisk: task.highRisk,
        noAiUsed: task.noAiUsed,
        privacyVeto: row.privacyVeto,
      });
      if (!result.applicable) throw new Error("YZ kaydının puanı uygulanamaz.");
      score = {
        d: scoreRow.d,
        i: scoreRow.i,
        r: scoreRow.r,
        dReason: scoreRow.dReason,
        iReason: scoreRow.iReason,
        rReason: scoreRow.rReason,
        dirPercent: scoreRow.dirPercent,
        band: result.band,
        vetoed: scoreRow.vetoed,
      };
    }

    return {
      id: row.id,
      taskId: row.taskId,
      ownerId: row.ownerId,
      ownerName: owner.name,
      status: row.status,
      tool: row.tool,
      ...(row.toolOther !== null ? { toolOther: row.toolOther } : {}),
      purpose: row.purpose,
      prompt: row.prompt,
      outputSummary: row.outputSummary,
      humanIntervention: row.humanIntervention,
      verificationEvidence: row.verificationEvidence,
      score,
      reviewerId: row.reviewerId,
      reviewComment: row.reviewComment,
      warnings: warningsOf(row.warnings),
      createdAt: dateTime(row.createdAt),
      updatedAt: dateTime(row.updatedAt),
    };
  }

  async function visibleRecord(
    userId: string,
    recordId: string
  ): Promise<RecordRow | null> {
    const record = await findRecord(recordId);
    if (!record || !(await roleIn(userId, record.teamId))) return null;
    return record;
  }

  async function ownedRecord(userId: string, recordId: string) {
    const record = await visibleRecord(userId, recordId);
    if (!record) throw NOT_FOUND();
    if (record.ownerId !== userId)
      throw new HttpError(
        403,
        "FORBIDDEN",
        "Bu işlem için kaydın sahibi olmalısınız."
      );
    return record;
  }

  async function writableTask(
    userId: string,
    taskId: string
  ): Promise<TaskRow> {
    const task = await findTask(taskId);
    if (!task) throw NOT_FOUND();
    const role = await roleIn(userId, task.teamId);
    if (!role) throw NOT_FOUND();
    const assignment = await db.orm.public.TaskAssignee.select("userId")
      .where({ taskId, userId })
      .first();
    if (!assignment || role === "evaluator")
      throw new HttpError(
        403,
        "FORBIDDEN",
        "YZ kaydı yalnız göreve atanmış ekip üyesi tarafından eklenebilir."
      );
    if (task.noAiUsed)
      throw new HttpError(
        409,
        "TASK_MARKED_NO_AI",
        "YZ kullanılmadı olarak işaretlenen göreve YZ kaydı eklenemez."
      );
    return task;
  }

  /**
   * FR-16: puanlanmış kayda sonradan gizli anahtar eklenip uyarı onaylanırsa gizlilik
   * vetosu kayıtlı puana da uygulanır (D = 1, DIR% = 0). Puan yoksa veya veto zaten
   * açıksa yeniden hesaplanacak bir şey yoktur.
   */
  async function privacyRescore(record: RecordRow, privacyVeto: boolean) {
    if (!privacyVeto || record.privacyVeto) return null;
    const [stored, task] = await Promise.all([
      db.orm.public.Score.select("d", "i", "r")
        .where({ recordId: record.id })
        .first(),
      findTask(record.taskId),
    ]);
    if (!stored || !task) return null;
    const result = calculateDirScore({
      d: stored.d,
      i: stored.i,
      r: stored.r,
      highRisk: task.highRisk,
      noAiUsed: task.noAiUsed,
      privacyVeto: true,
    });
    return result.applicable ? { previousD: stored.d, result } : null;
  }

  async function writeAudit(
    tx: Parameters<Parameters<Db["transaction"]>[0]>[0],
    input: {
      teamId: string;
      recordId: string;
      actorId: string;
      action:
        | "created"
        | "updated"
        | "scored"
        | "approval_reset"
        | "submitted"
        | "approved"
        | "changes_requested";
      changes?: AuditChanges;
    }
  ) {
    await tx.orm.public.AuditLog.create({
      teamId: input.teamId,
      recordId: input.recordId,
      actorId: input.actorId,
      action: input.action,
      changes: input.changes ?? null,
    });
  }

  return {
    async createRecord(userId, taskId, input) {
      const task = await writableTask(userId, taskId);
      const secretFields = secretFieldsOf({
        purpose: input.purpose,
        prompt: input.prompt,
        outputSummary: input.outputSummary,
        humanIntervention: input.humanIntervention,
        verificationEvidence: input.verificationEvidence,
      });
      if (secretFields.length > 0 && !input.acknowledgeSecretWarning)
        throw new HttpError(
          422,
          "SECRET_PATTERN_DETECTED",
          "Metinde gizli anahtar olabilecek bir değer bulundu; devam etmek için uyarıyı onaylayın.",
          secretFields.map((field) => ({
            field,
            message: "Gizli anahtar kalıbı bulundu.",
          }))
        );

      const hasSecret = secretFields.length > 0;
      const warnings: RecordWarning[] = [];
      if (!input.humanIntervention.trim()) warnings.push("PASSIVE_DELEGATION");
      if (hasSecret) warnings.push("SECRET_PATTERN");

      const recordId = await db.transaction(async (tx) => {
        const created = await tx.orm.public.AiRecord.create({
          taskId,
          teamId: task.teamId,
          ownerId: userId,
          tool: input.tool,
          toolOther: input.tool === "other" ? input.toolOther! : null,
          purpose: input.purpose,
          prompt: input.prompt,
          outputSummary: input.outputSummary,
          humanIntervention: input.humanIntervention,
          verificationEvidence: input.verificationEvidence,
          status: "draft",
          privacyVeto: hasSecret,
          warnings,
        });
        await writeAudit(tx, {
          teamId: task.teamId,
          recordId: created.id,
          actorId: userId,
          action: "created",
          changes: { status: { from: null, to: "draft" } },
        });
        return created.id;
      });

      const created = await findRecord(recordId);
      if (!created) throw new Error("Oluşturulan YZ kaydı bulunamadı.");
      return toDetails(created);
    },

    async listTaskRecords(userId, taskId) {
      const task = await findTask(taskId);
      if (!task || !(await roleIn(userId, task.teamId))) return null;
      const rows = (await db.orm.public.AiRecord.select(...RECORD_FIELDS)
        .where({ taskId })
        .all()) as RecordRow[];
      rows.sort((left, right) =>
        dateTime(left.createdAt).localeCompare(dateTime(right.createdAt))
      );
      return Promise.all(rows.map(toDetails));
    },

    async getRecord(userId, recordId) {
      const record = await visibleRecord(userId, recordId);
      return record ? toDetails(record) : null;
    },

    async updateRecord(userId, recordId, input) {
      const record = await ownedRecord(userId, recordId);
      const plan = buildUpdatePlan(record, input);
      if (plan.hasSecret && !input.acknowledgeSecretWarning)
        throw new HttpError(
          422,
          "SECRET_PATTERN_DETECTED",
          "Metinde gizli anahtar olabilecek bir değer bulundu; devam etmek için uyarıyı onaylayın.",
          secretFieldsOf({
            purpose: plan.data.purpose,
            prompt: plan.data.prompt,
            outputSummary: plan.data.outputSummary,
            humanIntervention: plan.data.humanIntervention,
            verificationEvidence: plan.data.verificationEvidence,
          }).map((field) => ({
            field,
            message: "Gizli anahtar kalıbı bulundu.",
          }))
        );

      const rescore = await privacyRescore(record, plan.data.privacyVeto);
      if (rescore) {
        const warnings = new Set(plan.data.warnings);
        warnings.delete("VETO_LOW_REVIEW");
        for (const warning of rescore.result.warnings) warnings.add(warning);
        plan.data.warnings = [...warnings];
      }

      await db.transaction(async (tx) => {
        await tx.orm.public.AiRecord.where({ id: record.id }).update(plan.data);
        if (rescore) {
          const { result } = rescore;
          await tx.orm.public.Score.where({ recordId: record.id }).update({
            d: result.d,
            dirPercent: result.dirPercent,
            vetoed: result.vetoed,
          });
          await writeAudit(tx, {
            teamId: record.teamId,
            recordId: record.id,
            actorId: userId,
            action: "scored",
            changes: { d: { from: rescore.previousD, to: result.d } },
          });
        }
        await writeAudit(tx, {
          teamId: record.teamId,
          recordId: record.id,
          actorId: userId,
          action: "updated",
          changes: plan.changes,
        });
        if (plan.resetsApproval)
          await writeAudit(tx, {
            teamId: record.teamId,
            recordId: record.id,
            actorId: userId,
            action: "approval_reset",
            changes: {
              status: { from: "approved", to: "pending_review" },
            },
          });
      });

      const updated = await findRecord(record.id);
      if (!updated) throw NOT_FOUND();
      return toDetails(updated);
    },

    async scoreRecord(userId, recordId, input) {
      const record = await ownedRecord(userId, recordId);
      const task = await findTask(record.taskId);
      if (!task) throw NOT_FOUND();
      const result = calculateDirScore({
        d: input.d,
        i: input.i,
        r: input.r,
        highRisk: task.highRisk,
        noAiUsed: task.noAiUsed,
        privacyVeto: record.privacyVeto,
      });
      if (!result.applicable)
        throw new HttpError(
          409,
          "TASK_MARKED_NO_AI",
          "YZ kullanılmadı olarak işaretlenen göreve puan verilemez."
        );

      const previousScore = await db.orm.public.Score.select(...SCORE_FIELDS)
        .where({ recordId })
        .first();
      const warnings = new Set(warningsOf(record.warnings));
      warnings.delete("VETO_LOW_REVIEW");
      warnings.delete("VETO_PRIVACY");
      for (const warning of result.warnings) warnings.add(warning);
      const resetsApproval = record.status === "approved";
      if (resetsApproval) warnings.add("APPROVAL_RESET");
      const status = resetsApproval ? "pending_review" : record.status;

      await db.transaction(async (tx) => {
        await tx.orm.public.Score.upsert({
          create: {
            recordId,
            teamId: record.teamId,
            d: result.d,
            i: result.i,
            r: result.r,
            dReason: input.dReason,
            iReason: input.iReason,
            rReason: input.rReason,
            dirPercent: result.dirPercent,
            vetoed: result.vetoed,
          },
          update: {
            d: result.d,
            i: result.i,
            r: result.r,
            dReason: input.dReason,
            iReason: input.iReason,
            rReason: input.rReason,
            dirPercent: result.dirPercent,
            vetoed: result.vetoed,
          },
        });
        await tx.orm.public.AiRecord.where({ id: record.id }).update({
          status,
          warnings: [...warnings],
          ...(resetsApproval ? { reviewerId: null, reviewComment: null } : {}),
        });
        const scoreChanges: AuditChanges = {};
        for (const field of [
          "d",
          "i",
          "r",
          "dReason",
          "iReason",
          "rReason",
        ] as const) {
          const previous = previousScore?.[field] ?? null;
          const current = input[field];
          if (previous !== current)
            scoreChanges[field] = {
              from: auditValue(previous, field),
              to: auditValue(current, field),
            };
        }
        await writeAudit(tx, {
          teamId: record.teamId,
          recordId: record.id,
          actorId: userId,
          action: "scored",
          changes: scoreChanges,
        });
        if (resetsApproval)
          await writeAudit(tx, {
            teamId: record.teamId,
            recordId: record.id,
            actorId: userId,
            action: "approval_reset",
            changes: {
              status: { from: "approved", to: "pending_review" },
            },
          });
      });

      const updated = await findRecord(record.id);
      if (!updated) throw NOT_FOUND();
      return toDetails(updated);
    },

    async submitRecord(userId, recordId) {
      const record = await ownedRecord(userId, recordId);
      if (record.status !== "draft" && record.status !== "changes_requested")
        throw new HttpError(
          409,
          "INVALID_STATUS",
          "Yalnız taslak veya düzeltme bekleyen kayıt onaya gönderilebilir."
        );
      const score = await db.orm.public.Score.select("id")
        .where({ recordId })
        .first();
      if (!score)
        throw new HttpError(
          409,
          "SCORE_REQUIRED",
          "Onaya göndermeden önce kayıt puanlanmalıdır."
        );

      await db.transaction(async (tx) => {
        await tx.orm.public.AiRecord.where({ id: record.id }).update({
          status: "pending_review",
          reviewerId: null,
          reviewComment: null,
        });
        await writeAudit(tx, {
          teamId: record.teamId,
          recordId: record.id,
          actorId: userId,
          action: "submitted",
          changes: {
            status: { from: record.status, to: "pending_review" },
          },
        });
      });

      const updated = await findRecord(record.id);
      if (!updated) throw NOT_FOUND();
      return toDetails(updated);
    },

    async reviewRecord(userId, recordId, input) {
      const record = await visibleRecord(userId, recordId);
      if (!record) throw NOT_FOUND();
      if (record.ownerId === userId)
        throw new HttpError(
          403,
          "SELF_REVIEW_FORBIDDEN",
          "Kayıt sahibi kendi kaydını inceleyemez."
        );
      const role = await roleIn(userId, record.teamId);
      if (role !== "lead" && role !== "member")
        throw new HttpError(
          403,
          "FORBIDDEN",
          "Bu işlem için ekip üyesi veya lider olmalısınız."
        );
      if (record.status !== "pending_review")
        throw new HttpError(
          409,
          "INVALID_STATUS",
          "Yalnız onay bekleyen kayıtlar incelenebilir."
        );

      const approved = input.decision === "approve";
      const status = approved ? "approved" : "changes_requested";
      const reviewComment = approved ? null : input.comment!;
      const warnings = new Set(warningsOf(record.warnings));
      if (approved) warnings.delete("APPROVAL_RESET");
      await db.transaction(async (tx) => {
        await tx.orm.public.AiRecord.where({ id: record.id }).update({
          status,
          reviewerId: userId,
          reviewComment,
          warnings: [...warnings],
        });
        await writeAudit(tx, {
          teamId: record.teamId,
          recordId: record.id,
          actorId: userId,
          action: approved ? "approved" : "changes_requested",
          changes: {
            status: { from: "pending_review", to: status },
            reviewerId: { from: record.reviewerId, to: userId },
            reviewComment: {
              from: auditValue(record.reviewComment, "reviewComment"),
              to: auditValue(reviewComment, "reviewComment"),
            },
          },
        });
      });

      const updated = await findRecord(record.id);
      if (!updated) throw NOT_FOUND();
      return toDetails(updated);
    },

    async getReviewQueue(userId, teamId) {
      const role = await roleIn(userId, teamId);
      if (!role) return null;
      if (role === "evaluator") return [];
      const rows = (await db.orm.public.AiRecord.select(...RECORD_FIELDS)
        .where({ teamId, status: "pending_review" })
        .all()) as RecordRow[];
      const reviewable = rows.filter((row) => row.ownerId !== userId);
      reviewable.sort((left, right) =>
        dateTime(left.createdAt).localeCompare(dateTime(right.createdAt))
      );
      return Promise.all(reviewable.map(toDetails));
    },
  };
}
