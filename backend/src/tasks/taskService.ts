import type { Db } from "../../prisma/db.js";
import { HttpError } from "../http/errors.js";
import type { TeamRole } from "../teams/teamService.js";

/** openapi.yaml → components.schemas.CreateTaskRequest */
export interface CreateTaskInput {
  phaseId: string;
  title: string;
  description?: string;
  dueDate?: string;
  assigneeIds: string[];
  highRisk?: boolean;
}

export interface ListTasksFilter {
  phaseId?: string;
  unassigned?: boolean;
}

export type TaskWarning = "DUE_AFTER_PHASE_END";

/** openapi.yaml → components.schemas.Task */
export interface TaskDetails {
  id: string;
  teamId: string;
  phaseId: string;
  title: string;
  description?: string;
  dueDate?: string;
  highRisk: boolean;
  noAiUsed: boolean;
  assigneeIds: string[];
  warnings: TaskWarning[];
}

export interface TaskService {
  /** Yalnız lider (FR-03, FR-04). Üye olmayan için 404, lider olmayan için 403. */
  createTask(
    userId: string,
    teamId: string,
    input: CreateTaskInput
  ): Promise<TaskDetails>;
  /** Ekip üyesi değilse null (404). */
  listTasks(
    userId: string,
    teamId: string,
    filter: ListTasksFilter
  ): Promise<TaskDetails[] | null>;
  /** Görev yoksa ya da kullanıcı görevin ekibinde değilse null (404). */
  getTask(userId: string, taskId: string): Promise<TaskDetails | null>;
  /** Atanmış üye veya lider (FR-06). Kaydı olan görev işaretlenemez: 409 TASK_HAS_RECORDS (R-15). */
  setNoAiUsed(
    userId: string,
    taskId: string,
    noAiUsed: boolean
  ): Promise<TaskDetails>;
}

const NOT_FOUND = () => new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");

const TASK_FIELDS = [
  "id",
  "teamId",
  "phaseId",
  "title",
  "description",
  "dueDate",
  "highRisk",
  "noAiUsed",
] as const;

interface TaskRow {
  id: string;
  teamId: string;
  phaseId: string;
  title: string;
  description: string | null;
  dueDate: unknown;
  highRisk: boolean;
  noAiUsed: boolean;
}

function dateOnly(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string") return value.slice(0, 10);
  throw new Error("Veritabanından geçersiz tarih döndü.");
}

/** UC-02 alternatif akış: son tarih faz bitişinden sonraysa görev oluşur, uyarı döner. */
export function dueWarnings(
  dueDate: string | undefined,
  phaseEndDate: string
): TaskWarning[] {
  return dueDate !== undefined && dueDate > phaseEndDate
    ? ["DUE_AFTER_PHASE_END"]
    : [];
}

export function createPrismaTaskService(db: Db): TaskService {
  /** Ekip izolasyonu (ADR-003): rol yalnız veritabanındaki üyelikten okunur. */
  async function roleIn(
    userId: string,
    teamId: string
  ): Promise<TeamRole | null> {
    const membership = await db.orm.public.Membership.select("role")
      .where({ teamId, userId })
      .first();
    return membership?.role ?? null;
  }

  async function phaseEnd(phaseId: string, teamId: string) {
    const phase = await db.orm.public.Phase.select("endDate")
      .where({ id: phaseId, teamId })
      .first();
    return phase ? dateOnly(phase.endDate)! : null;
  }

  async function assigneesOf(taskId: string): Promise<string[]> {
    const rows = await db.orm.public.TaskAssignee.select("userId")
      .where({ taskId })
      .all();
    return rows.map((row) => row.userId).sort();
  }

  async function toDetails(row: TaskRow): Promise<TaskDetails> {
    const dueDate = dateOnly(row.dueDate);
    const end = await phaseEnd(row.phaseId, row.teamId);
    return {
      id: row.id,
      teamId: row.teamId,
      phaseId: row.phaseId,
      title: row.title,
      ...(row.description !== null ? { description: row.description } : {}),
      ...(dueDate !== undefined ? { dueDate } : {}),
      highRisk: row.highRisk,
      noAiUsed: row.noAiUsed,
      assigneeIds: await assigneesOf(row.id),
      warnings: end === null ? [] : dueWarnings(dueDate, end),
    };
  }

  async function findTask(taskId: string): Promise<TaskRow | null> {
    return (await db.orm.public.Task.select(...TASK_FIELDS)
      .where({ id: taskId })
      .first()) as TaskRow | null;
  }

  async function validateAssignees(teamId: string, assigneeIds: string[]) {
    for (const assigneeId of assigneeIds) {
      const role = await roleIn(assigneeId, teamId);
      if (role !== "lead" && role !== "member")
        throw new HttpError(
          422,
          "VALIDATION_ERROR",
          "Görev yalnız ekibin lider veya üyelerine atanabilir."
        );
    }
  }

  return {
    async createTask(userId, teamId, input) {
      const role = await roleIn(userId, teamId);
      if (!role) throw NOT_FOUND();
      if (role !== "lead")
        throw new HttpError(
          403,
          "FORBIDDEN",
          "Bu işlem için ekip lideri olmalısınız."
        );
      if ((await phaseEnd(input.phaseId, teamId)) === null)
        throw new HttpError(422, "VALIDATION_ERROR", "Faz bu ekibe ait değil.");
      await validateAssignees(teamId, input.assigneeIds);

      const taskId = await db.transaction(async (tx) => {
        const task = await tx.orm.public.Task.create({
          teamId,
          phaseId: input.phaseId,
          title: input.title,
          description: input.description ?? null,
          dueDate: input.dueDate ?? null,
          highRisk: input.highRisk ?? false,
        });
        for (const assigneeId of input.assigneeIds) {
          await tx.orm.public.TaskAssignee.create({
            taskId: task.id,
            teamId,
            userId: assigneeId,
          });
        }
        return task.id;
      });

      const created = await findTask(taskId);
      if (!created) throw new Error("Oluşturulan görev bulunamadı.");
      return toDetails(created);
    },

    async listTasks(userId, teamId, filter) {
      if (!(await roleIn(userId, teamId))) return null;
      const where = filter.phaseId
        ? { teamId, phaseId: filter.phaseId }
        : { teamId };
      const rows = (await db.orm.public.Task.select(...TASK_FIELDS)
        .where(where)
        .all()) as TaskRow[];
      const tasks = await Promise.all(rows.map(toDetails));
      const visible = filter.unassigned
        ? tasks.filter((task) => task.assigneeIds.length === 0)
        : tasks;
      return visible.sort((left, right) => left.id.localeCompare(right.id));
    },

    async getTask(userId, taskId) {
      const task = await findTask(taskId);
      if (!task || !(await roleIn(userId, task.teamId))) return null;
      return toDetails(task);
    },

    async setNoAiUsed(userId, taskId, noAiUsed) {
      const task = await findTask(taskId);
      const role = task ? await roleIn(userId, task.teamId) : null;
      if (!task || !role) throw NOT_FOUND();

      const assignees = await assigneesOf(taskId);
      if (role !== "lead" && !(role === "member" && assignees.includes(userId)))
        throw new HttpError(
          403,
          "FORBIDDEN",
          "Bu işlem için göreve atanmış üye ya da ekip lideri olmalısınız."
        );

      if (noAiUsed) {
        const record = await db.orm.public.AiRecord.select("id")
          .where({ taskId })
          .first();
        if (record)
          throw new HttpError(
            409,
            "TASK_HAS_RECORDS",
            'YZ kaydı olan görev "YZ kullanılmadı" olarak işaretlenemez.'
          );
      }

      await db.orm.public.Task.where({ id: taskId }).update({ noAiUsed });
      const updated = await findTask(taskId);
      if (!updated) throw NOT_FOUND();
      return toDetails(updated);
    },
  };
}
