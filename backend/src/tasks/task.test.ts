import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createDb } from "../../prisma/db.js";
import { createApp } from "../app.js";
import { SESSION_COOKIE, signSession } from "../auth/session.js";
import { createPrismaUserRepository } from "../auth/userRepository.js";
import type { AppConfig } from "../config.js";
import { createPrismaTeamService } from "../teams/teamService.js";
import { createPrismaTaskService, dueWarnings } from "./taskService.js";

// Beklenen değerler openapi.yaml (görev uçları, Task şeması), UC-02, FR-03, FR-04, FR-06, R-15,
// ADR-003 ve TC-04, TC-21'den elle çıkarılmıştır.

describe("Son tarih uyarısı (UC-02 alternatif akış)", () => {
  it("son tarih faz bitişinden sonraysa DUE_AFTER_PHASE_END döner", () => {
    expect(dueWarnings("2027-02-01", "2027-01-31")).toEqual([
      "DUE_AFTER_PHASE_END",
    ]);
  });

  it("son tarih faz bitişine eşit ya da önceyse ya da yoksa uyarı yok", () => {
    expect(dueWarnings("2027-01-31", "2027-01-31")).toEqual([]);
    expect(dueWarnings("2026-12-15", "2027-01-31")).toEqual([]);
    expect(dueWarnings(undefined, "2027-01-31")).toEqual([]);
  });
});

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const SECRET = "test-anahtari-en-az-otuz-iki-karakter-uzunlukta";
const CONFIG: AppConfig = {
  jwtSecret: SECRET,
  secureCookies: false,
  trustProxy: false,
};
const PHASE = {
  number: 3,
  name: "Mimari ve kodlama",
  startDate: "2026-11-01",
  endDate: "2026-11-30",
};

describe.runIf(TEST_DATABASE_URL)("Görev uçları (test DB)", () => {
  const db = createDb(TEST_DATABASE_URL ?? "postgresql://atlandi");
  const users = createPrismaUserRepository(db);
  const app = createApp({
    config: CONFIG,
    users,
    teams: createPrismaTeamService(db),
    tasks: createPrismaTaskService(db),
    validateResponses: true,
  });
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

  function cookieFor(userId: string): string {
    return `${SESSION_COOKIE}=${signSession(userId, SECRET)}`;
  }

  async function createUser(name: string) {
    const user = await users.create({
      name,
      email: `task-test-${randomUUID()}@ornek.edu.tr`,
      passwordHash: "test-parola-ozeti",
    });
    createdUserIds.push(user.id);
    return user;
  }

  /** Lider + iki üye + bir değerlendiricili ekip ve bir faz. */
  async function teamWithPhase(name: string) {
    const lead = await createUser(`${name} lideri`);
    const memberA = await createUser(`${name} üyesi A`);
    const memberB = await createUser(`${name} üyesi B`);
    const evaluator = await createUser(`${name} değerlendiricisi`);
    const team = await request(app)
      .post("/api/teams")
      .set("Cookie", cookieFor(lead.id))
      .send({ name, course: "Test dersi", term: "2026 Güz" })
      .expect(201);
    createdTeamIds.push(team.body.id);
    for (const [user, role] of [
      [memberA, "member"],
      [memberB, "member"],
      [evaluator, "evaluator"],
    ] as const) {
      await db.orm.public.Membership.create({
        teamId: team.body.id,
        userId: user.id,
        role,
      });
    }
    const phase = await request(app)
      .post(`/api/teams/${team.body.id}/phases`)
      .set("Cookie", cookieFor(lead.id))
      .send(PHASE)
      .expect(201);
    return {
      teamId: team.body.id as string,
      phaseId: phase.body.id as string,
      lead,
      memberA,
      memberB,
      evaluator,
    };
  }

  it("TC-04: lider görev oluşturur, 2 üye atar, yüksek riskli işaretler; görev iki üyede de görünür", async () => {
    const ctx = await teamWithPhase("TC-04 ekibi");
    const created = await request(app)
      .post(`/api/teams/${ctx.teamId}/tasks`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({
        phaseId: ctx.phaseId,
        title: "DIR modülü testleri",
        dueDate: "2026-11-25",
        assigneeIds: [ctx.memberA.id, ctx.memberB.id],
        highRisk: true,
      })
      .expect(201);

    expect(created.body).toMatchObject({
      teamId: ctx.teamId,
      phaseId: ctx.phaseId,
      title: "DIR modülü testleri",
      dueDate: "2026-11-25",
      highRisk: true,
      noAiUsed: false,
      warnings: [],
    });
    expect(created.body.assigneeIds).toEqual(
      [ctx.memberA.id, ctx.memberB.id].sort()
    );

    for (const member of [ctx.memberA, ctx.memberB]) {
      const seen = await request(app)
        .get(`/api/tasks/${created.body.id}`)
        .set("Cookie", cookieFor(member.id))
        .expect(200);
      expect(seen.body.highRisk).toBe(true);
      expect(seen.body.assigneeIds).toContain(member.id);

      const list = await request(app)
        .get(`/api/teams/${ctx.teamId}/tasks`)
        .set("Cookie", cookieFor(member.id))
        .expect(200);
      expect(list.body.map((task: { id: string }) => task.id)).toEqual([
        created.body.id,
      ]);
    }
  });

  it("görev oluşturmayı yalnız lider yapar: üye ve değerlendirici 403", async () => {
    const ctx = await teamWithPhase("Yetki ekibi");
    for (const user of [ctx.memberA, ctx.evaluator]) {
      const res = await request(app)
        .post(`/api/teams/${ctx.teamId}/tasks`)
        .set("Cookie", cookieFor(user.id))
        .send({ phaseId: ctx.phaseId, title: "İzinsiz", assigneeIds: [] })
        .expect(403);
      expect(res.body.code).toBe("FORBIDDEN");
    }
  });

  it("son tarih faz bitişinden sonraysa görev oluşur ve DUE_AFTER_PHASE_END döner", async () => {
    const ctx = await teamWithPhase("Son tarih ekibi");
    const res = await request(app)
      .post(`/api/teams/${ctx.teamId}/tasks`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({
        phaseId: ctx.phaseId,
        title: "Geç görev",
        dueDate: "2026-12-01",
        assigneeIds: [ctx.memberA.id],
      })
      .expect(201);
    expect(res.body.warnings).toEqual(["DUE_AFTER_PHASE_END"]);
    expect(res.body.highRisk).toBe(false);
  });

  it("atanmamış görevler unassigned=true ile süzülür", async () => {
    const ctx = await teamWithPhase("Atama ekibi");
    const assigned = await request(app)
      .post(`/api/teams/${ctx.teamId}/tasks`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({
        phaseId: ctx.phaseId,
        title: "Atanmış",
        assigneeIds: [ctx.memberA.id],
      })
      .expect(201);
    const unassigned = await request(app)
      .post(`/api/teams/${ctx.teamId}/tasks`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({ phaseId: ctx.phaseId, title: "Atanmamış", assigneeIds: [] })
      .expect(201);

    const all = await request(app)
      .get(`/api/teams/${ctx.teamId}/tasks`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .expect(200);
    expect(all.body.map((task: { id: string }) => task.id).sort()).toEqual(
      [assigned.body.id, unassigned.body.id].sort()
    );

    const onlyUnassigned = await request(app)
      .get(`/api/teams/${ctx.teamId}/tasks?unassigned=true`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .expect(200);
    expect(onlyUnassigned.body.map((task: { id: string }) => task.id)).toEqual([
      unassigned.body.id,
    ]);
  });

  it("ekip dışı ya da değerlendirici atanamaz, başka ekibin fazı kullanılamaz: 422", async () => {
    const ctx = await teamWithPhase("Doğrulama ekibi");
    const other = await teamWithPhase("Diğer ekip");
    const cases = [
      { phaseId: ctx.phaseId, assigneeIds: [other.memberA.id] },
      { phaseId: ctx.phaseId, assigneeIds: [ctx.evaluator.id] },
      { phaseId: other.phaseId, assigneeIds: [] },
    ];
    for (const body of cases) {
      const res = await request(app)
        .post(`/api/teams/${ctx.teamId}/tasks`)
        .set("Cookie", cookieFor(ctx.lead.id))
        .send({ ...body, title: "Geçersiz" })
        .expect(422);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    }
  });

  it("başka ekibin görevleri ve görev uçları 404 döner (TC-16, ADR-003)", async () => {
    const ctx = await teamWithPhase("Gizli ekip");
    const outsider = await createUser("Dışarıdaki kullanıcı");
    const task = await request(app)
      .post(`/api/teams/${ctx.teamId}/tasks`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({ phaseId: ctx.phaseId, title: "Gizli görev", assigneeIds: [] })
      .expect(201);

    const responses = [
      await request(app)
        .post(`/api/teams/${ctx.teamId}/tasks`)
        .set("Cookie", cookieFor(outsider.id))
        .send({ phaseId: ctx.phaseId, title: "Sızma", assigneeIds: [] }),
      await request(app)
        .get(`/api/teams/${ctx.teamId}/tasks`)
        .set("Cookie", cookieFor(outsider.id)),
      await request(app)
        .get(`/api/tasks/${task.body.id}`)
        .set("Cookie", cookieFor(outsider.id)),
      await request(app)
        .put(`/api/tasks/${task.body.id}/no-ai`)
        .set("Cookie", cookieFor(outsider.id))
        .send({ noAiUsed: true }),
    ];
    for (const res of responses) {
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("NOT_FOUND");
      expect(res.text).not.toContain("Gizli görev");
    }
  });

  it("YZ kullanılmadı: atanmış üye ve lider işaretler; atanmamış üye ve değerlendirici 403", async () => {
    const ctx = await teamWithPhase("YZ kullanılmadı ekibi");
    const task = await request(app)
      .post(`/api/teams/${ctx.teamId}/tasks`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({
        phaseId: ctx.phaseId,
        title: "Elle yazılan görev",
        assigneeIds: [ctx.memberA.id],
        highRisk: true,
      })
      .expect(201);

    for (const user of [ctx.memberB, ctx.evaluator]) {
      const res = await request(app)
        .put(`/api/tasks/${task.body.id}/no-ai`)
        .set("Cookie", cookieFor(user.id))
        .send({ noAiUsed: true })
        .expect(403);
      expect(res.body.code).toBe("FORBIDDEN");
    }

    const marked = await request(app)
      .put(`/api/tasks/${task.body.id}/no-ai`)
      .set("Cookie", cookieFor(ctx.memberA.id))
      .send({ noAiUsed: true })
      .expect(200);
    expect(marked.body).toMatchObject({ noAiUsed: true, highRisk: true });

    const unmarked = await request(app)
      .put(`/api/tasks/${task.body.id}/no-ai`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({ noAiUsed: false })
      .expect(200);
    expect(unmarked.body.noAiUsed).toBe(false);
  });

  it('TC-21: YZ kaydı olan görev "YZ kullanılmadı" yapılamaz: 409 TASK_HAS_RECORDS, görev değişmez', async () => {
    const ctx = await teamWithPhase("TC-21 ekibi");
    const task = await request(app)
      .post(`/api/teams/${ctx.teamId}/tasks`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({
        phaseId: ctx.phaseId,
        title: "YZ ile yapılan görev",
        assigneeIds: [ctx.memberA.id],
      })
      .expect(201);
    await db.orm.public.AiRecord.create({
      taskId: task.body.id,
      teamId: ctx.teamId,
      ownerId: ctx.memberA.id,
      tool: "claude",
      purpose: "Test taslağı",
      prompt: "Uydurma komut",
      outputSummary: "Uydurma çıktı",
      humanIntervention: "Gözden geçirildi",
      verificationEvidence: "Testler çalıştırıldı",
    });

    const res = await request(app)
      .put(`/api/tasks/${task.body.id}/no-ai`)
      .set("Cookie", cookieFor(ctx.memberA.id))
      .send({ noAiUsed: true })
      .expect(409);
    expect(res.body.code).toBe("TASK_HAS_RECORDS");

    const after = await request(app)
      .get(`/api/tasks/${task.body.id}`)
      .set("Cookie", cookieFor(ctx.memberA.id))
      .expect(200);
    expect(after.body.noAiUsed).toBe(false);
  });
});
