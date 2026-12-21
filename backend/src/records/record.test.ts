import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "../../prisma/db.js";
import { createApp } from "../app.js";
import { HttpError } from "../http/errors.js";
import { SESSION_COOKIE, signSession } from "../auth/session.js";
import { createPrismaUserRepository } from "../auth/userRepository.js";
import type { AppConfig } from "../config.js";
import { createPrismaTaskService } from "../tasks/taskService.js";
import { createPrismaTeamService } from "../teams/teamService.js";
import { createPrismaAiRecordService } from "./recordService.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const SECRET = "test-anahtari-en-az-otuz-iki-karakter-uzunlukta";
const CONFIG: AppConfig = {
  jwtSecret: SECRET,
  secureCookies: false,
  trustProxy: false,
};

const RECORD_INPUT = {
  tool: "copilot",
  purpose: "F3-10 kayıt servisinin test edilmesi",
  prompt: "Mevcut API kontratını incele",
  outputSummary: "Taslak uygulama",
  humanIntervention: "Yetki ve test kapsamı kontrol edildi",
  verificationEvidence: "Build ve test çıktıları incelendi",
};

describe.runIf(TEST_DATABASE_URL)("YZ kayıt uçları (test DB)", () => {
  const db = createDb(TEST_DATABASE_URL ?? "postgresql://atlandi");
  const users = createPrismaUserRepository(db);
  const app = createApp({
    config: CONFIG,
    users,
    teams: createPrismaTeamService(db),
    tasks: createPrismaTaskService(db),
    records: createPrismaAiRecordService(db),
    validateResponses: true,
  });
  const createdUserIds: string[] = [];
  const createdTeamIds: string[] = [];

  afterAll(async () => {
    for (const teamId of createdTeamIds)
      await db.orm.public.Team.where({ id: teamId }).delete();
    for (const userId of createdUserIds)
      await db.orm.public.User.where({ id: userId }).delete();
    await db.close();
  });

  function cookieFor(userId: string): string {
    return `${SESSION_COOKIE}=${signSession(userId, SECRET)}`;
  }

  async function createUser(name: string) {
    const user = await users.create({
      name,
      email: `record-test-${randomUUID()}@ornek.edu.tr`,
      passwordHash: "test-parola-ozeti",
    });
    createdUserIds.push(user.id);
    return user;
  }

  async function createContext(name: string, highRisk = false) {
    const lead = await createUser(`${name} lideri`);
    const member = await createUser(`${name} üyesi`);
    const otherMember = await createUser(`${name} diğer üyesi`);
    const evaluator = await createUser(`${name} değerlendiricisi`);
    const team = await request(app)
      .post("/api/teams")
      .set("Cookie", cookieFor(lead.id))
      .send({ name, course: "Test dersi", term: "2026 Güz" })
      .expect(201);
    createdTeamIds.push(team.body.id);
    for (const [user, role] of [
      [member, "member"],
      [otherMember, "member"],
      [evaluator, "evaluator"],
    ] as const)
      await db.orm.public.Membership.create({
        teamId: team.body.id,
        userId: user.id,
        role,
      });

    const phase = await request(app)
      .post(`/api/teams/${team.body.id}/phases`)
      .set("Cookie", cookieFor(lead.id))
      .send({
        number: 1,
        name: "Test fazı",
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      })
      .expect(201);
    const task = await request(app)
      .post(`/api/teams/${team.body.id}/tasks`)
      .set("Cookie", cookieFor(lead.id))
      .send({
        phaseId: phase.body.id,
        title: "Test görevi",
        assigneeIds: [member.id],
        highRisk,
      })
      .expect(201);
    return {
      teamId: team.body.id as string,
      taskId: task.body.id as string,
      lead,
      member,
      otherMember,
      evaluator,
    };
  }

  async function createRecord(ctx: Awaited<ReturnType<typeof createContext>>) {
    return request(app)
      .post(`/api/tasks/${ctx.taskId}/ai-records`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send(RECORD_INPUT)
      .expect(201);
  }

  it("TC-05: şema dışı kayıt reddedilir; geçerli kayıt taslak olarak listelenip okunur", async () => {
    const ctx = await createContext("TC-05 ekibi");
    const invalid = await request(app)
      .post(`/api/tasks/${ctx.taskId}/ai-records`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({ purpose: "Araç alanı eksik" })
      .expect(422);
    expect(invalid.body.code).toBe("VALIDATION_ERROR");
    const empty = await request(app)
      .get(`/api/tasks/${ctx.taskId}/ai-records`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(200);
    expect(empty.body).toEqual([]);

    const created = await createRecord(ctx);
    expect(created.body).toMatchObject({
      taskId: ctx.taskId,
      ownerId: ctx.member.id,
      ownerName: ctx.member.name,
      status: "draft",
      score: null,
      warnings: [],
    });

    const [details, list] = await Promise.all([
      request(app)
        .get(`/api/ai-records/${created.body.id}`)
        .set("Cookie", cookieFor(ctx.otherMember.id))
        .expect(200),
      request(app)
        .get(`/api/tasks/${ctx.taskId}/ai-records`)
        .set("Cookie", cookieFor(ctx.otherMember.id))
        .expect(200),
    ]);
    expect(details.body.id).toBe(created.body.id);
    expect(list.body.map((record: { id: string }) => record.id)).toEqual([
      created.body.id,
    ]);
  });

  it("boş insan müdahalesini PASSIVE_DELEGATION olarak uyarır ve YZ kullanılmadı görevini engeller", async () => {
    const ctx = await createContext("Pasif devretme ekibi");
    const passive = await request(app)
      .post(`/api/tasks/${ctx.taskId}/ai-records`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({ ...RECORD_INPUT, humanIntervention: "" })
      .expect(201);
    expect(passive.body.warnings).toContain("PASSIVE_DELEGATION");

    const noAiContext = await createContext("YZ yok ekibi");
    await request(app)
      .put(`/api/tasks/${noAiContext.taskId}/no-ai`)
      .set("Cookie", cookieFor(noAiContext.member.id))
      .send({ noAiUsed: true })
      .expect(200);
    const rejected = await request(app)
      .post(`/api/tasks/${noAiContext.taskId}/ai-records`)
      .set("Cookie", cookieFor(noAiContext.member.id))
      .send(RECORD_INPUT)
      .expect(409);
    expect(rejected.body.code).toBe("TASK_MARKED_NO_AI");
  });

  it("göreve atanmayan üyeler yazamaz; dış ekip kayıt erişimi 404 olur", async () => {
    const ctx = await createContext("İzolasyon ekibi");
    const created = await createRecord(ctx);

    const unassigned = await request(app)
      .post(`/api/tasks/${ctx.taskId}/ai-records`)
      .set("Cookie", cookieFor(ctx.otherMember.id))
      .send(RECORD_INPUT)
      .expect(403);
    expect(unassigned.body.code).toBe("FORBIDDEN");

    const outsider = await createUser("Dış kullanıcı");
    const hidden = await request(app)
      .get(`/api/ai-records/${created.body.id}`)
      .set("Cookie", cookieFor(outsider.id))
      .expect(404);
    expect(hidden.body.code).toBe("NOT_FOUND");
  });

  it("TC-17/25: gizli anahtar uyarısı onaylanmadan kayıt olmaz; onaylı gizlilik vetosu puanlanır", async () => {
    const ctx = await createContext("Gizlilik vetosu ekibi");
    const prompt = "Use sk-1234567890abcdef to authenticate";
    const refused = await request(app)
      .post(`/api/tasks/${ctx.taskId}/ai-records`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({ ...RECORD_INPUT, prompt })
      .expect(422);
    expect(refused.body).toMatchObject({
      code: "SECRET_PATTERN_DETECTED",
      details: [{ field: "prompt" }],
    });

    const created = await request(app)
      .post(`/api/tasks/${ctx.taskId}/ai-records`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({ ...RECORD_INPUT, prompt, acknowledgeSecretWarning: true })
      .expect(201);
    expect(created.body.warnings).toContain("SECRET_PATTERN");

    const scored = await request(app)
      .put(`/api/ai-records/${created.body.id}/score`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({
        d: 5,
        i: 4,
        r: 5,
        dReason: "Bağlam incelendi",
        iReason: "Yönlendirme yapıldı",
        rReason: "Çıktı test edildi",
      })
      .expect(200);
    expect(scored.body.score).toMatchObject({
      d: 1,
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
    });
    expect(scored.body.warnings).toContain("VETO_PRIVACY");
  });

  it("FR-16: puanlandıktan sonra onaylanarak eklenen gizli anahtar kayıtlı puanı veto eder", async () => {
    const ctx = await createContext("Sonradan gizlilik ekibi");
    const created = await createRecord(ctx);
    const scored = await request(app)
      .put(`/api/ai-records/${created.body.id}/score`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({
        d: 5,
        i: 4,
        r: 5,
        dReason: "Bağlam incelendi",
        iReason: "Yönlendirme yapıldı",
        rReason: "Çıktı test edildi",
      })
      .expect(200);
    // 5 × 4 × 5 × 0,8 = 80 → bant 61–100
    expect(scored.body.score).toMatchObject({
      dirPercent: 80,
      band: "61-100",
      vetoed: false,
    });

    const patched = await request(app)
      .patch(`/api/ai-records/${created.body.id}`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({
        prompt: "Use sk-1234567890abcdef to authenticate",
        acknowledgeSecretWarning: true,
      })
      .expect(200);
    // Gizlilik vetosu: D = 1 kabul edilir, veto nedeniyle DIR% = 0 → bant 0–10
    expect(patched.body.score).toMatchObject({
      d: 1,
      i: 4,
      r: 5,
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
    });
    expect(patched.body.warnings).toEqual(
      expect.arrayContaining(["SECRET_PATTERN", "VETO_PRIVACY"])
    );

    const stored = await db.orm.public.Score.select("d", "dirPercent", "vetoed")
      .where({ recordId: created.body.id })
      .first();
    expect(stored).toMatchObject({ d: 1, dirPercent: 0, vetoed: true });
    const history = await db.orm.public.AuditLog.select("action")
      .where({ recordId: created.body.id })
      .all();
    expect(history.filter((entry) => entry.action === "scored")).toHaveLength(
      2
    );
  });

  it("yüksek riskte R<4 puanlamayı veto eder; başka üye puanlayamaz", async () => {
    const ctx = await createContext("Yüksek risk ekibi", true);
    const created = await createRecord(ctx);
    const forbidden = await request(app)
      .put(`/api/ai-records/${created.body.id}/score`)
      .set("Cookie", cookieFor(ctx.otherMember.id))
      .send({
        d: 5,
        i: 5,
        r: 3,
        dReason: "Gerekçe",
        iReason: "Gerekçe",
        rReason: "Gerekçe",
      })
      .expect(403);
    expect(forbidden.body.code).toBe("FORBIDDEN");

    const scored = await request(app)
      .put(`/api/ai-records/${created.body.id}/score`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({
        d: 5,
        i: 5,
        r: 3,
        dReason: "Bağlam incelendi",
        iReason: "Yönlendirme yapıldı",
        rReason: "Bağımsız doğrulama eksik",
      })
      .expect(200);
    expect(scored.body.score).toMatchObject({
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
    });
    expect(scored.body.warnings).toContain("VETO_LOW_REVIEW");
  });

  it("TC-19: puansız kayıt onaya gönderilmez ve taslak kalır", async () => {
    const ctx = await createContext("Puansız gönderim ekibi");
    const created = await createRecord(ctx);
    const rejected = await request(app)
      .post(`/api/ai-records/${created.body.id}/submit`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(409);
    expect(rejected.body.code).toBe("SCORE_REQUIRED");

    const unchanged = await request(app)
      .get(`/api/ai-records/${created.body.id}`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(200);
    expect(unchanged.body.status).toBe("draft");
  });

  it("TC-13: sahibi kendini inceleyemez; akran düzeltme ister, sonra onaylar", async () => {
    const ctx = await createContext("Akran inceleme ekibi");
    const created = await createRecord(ctx);
    await request(app)
      .put(`/api/ai-records/${created.body.id}/score`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({
        d: 4,
        i: 4,
        r: 4,
        dReason: "Bağlam incelendi",
        iReason: "Yönlendirme yapıldı",
        rReason: "Testler çalıştırıldı",
      })
      .expect(200);
    await request(app)
      .post(`/api/ai-records/${created.body.id}/submit`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe("pending_review"));

    const selfReview = await request(app)
      .post(`/api/ai-records/${created.body.id}/review`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({ decision: "approve" })
      .expect(403);
    expect(selfReview.body.code).toBe("SELF_REVIEW_FORBIDDEN");
    const stillPending = await request(app)
      .get(`/api/ai-records/${created.body.id}`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(200);
    expect(stillPending.body).toMatchObject({
      status: "pending_review",
      reviewerId: null,
    });

    const ownQueue = await request(app)
      .get(`/api/teams/${ctx.teamId}/review-queue`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(200);
    expect(ownQueue.body).toEqual([]);
    const reviewerQueue = await request(app)
      .get(`/api/teams/${ctx.teamId}/review-queue`)
      .set("Cookie", cookieFor(ctx.otherMember.id))
      .expect(200);
    expect(
      reviewerQueue.body.map((record: { id: string }) => record.id)
    ).toEqual([created.body.id]);

    const requested = await request(app)
      .post(`/api/ai-records/${created.body.id}/review`)
      .set("Cookie", cookieFor(ctx.otherMember.id))
      .send({ decision: "request_changes", comment: "Doğrulamayı açıkla." })
      .expect(200);
    expect(requested.body).toMatchObject({
      status: "changes_requested",
      reviewerId: ctx.otherMember.id,
      reviewComment: "Doğrulamayı açıkla.",
    });

    const resubmitted = await request(app)
      .post(`/api/ai-records/${created.body.id}/submit`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(200);
    expect(resubmitted.body.status).toBe("pending_review");
    const approved = await request(app)
      .post(`/api/ai-records/${created.body.id}/review`)
      .set("Cookie", cookieFor(ctx.otherMember.id))
      .send({ decision: "approve" })
      .expect(200);
    expect(approved.body).toMatchObject({
      status: "approved",
      reviewerId: ctx.otherMember.id,
      reviewComment: null,
    });
  });

  it("TC-14/20: onaylı kaydı düzenlemek veya puanlamak onayı düşürüp geçmişe yazar", async () => {
    const ctx = await createContext("Onay yenileme ekibi");
    const created = await createRecord(ctx);
    await db.orm.public.AiRecord.where({ id: created.body.id }).update({
      status: "approved",
      reviewerId: ctx.otherMember.id,
    });

    const edited = await request(app)
      .patch(`/api/ai-records/${created.body.id}`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({ outputSummary: "Gözden geçirilmiş çıktı" })
      .expect(200);
    expect(edited.body.status).toBe("pending_review");
    expect(edited.body.warnings).toContain("APPROVAL_RESET");

    await db.orm.public.AiRecord.where({ id: created.body.id }).update({
      status: "approved",
      reviewerId: ctx.otherMember.id,
    });
    const rescored = await request(app)
      .put(`/api/ai-records/${created.body.id}/score`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({
        d: 4,
        i: 4,
        r: 4,
        dReason: "Bağlam incelendi",
        iReason: "Yönlendirme yapıldı",
        rReason: "Testler çalıştırıldı",
      })
      .expect(200);
    expect(rescored.body.status).toBe("pending_review");
    expect(rescored.body.warnings).toContain("APPROVAL_RESET");

    const history = await db.orm.public.AuditLog.select("action")
      .where({ recordId: created.body.id })
      .all();
    expect(history.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(["updated", "scored", "approval_reset"])
    );
  });

  /**
   * F4-04 beyaz kutu: reviewRecord temel yolları (docs/test/beyaz-kutu-mccabe.md, bölüm 2b).
   * Yalnız mevcut testlerin çalıştırmadığı yollar: Y2 (TC-43) ve Y4 (TC-44).
   */
  async function pendingRecord(ctx: Awaited<ReturnType<typeof createContext>>) {
    const created = await createRecord(ctx);
    await request(app)
      .put(`/api/ai-records/${created.body.id}/score`)
      .set("Cookie", cookieFor(ctx.member.id))
      .send({
        d: 4,
        i: 4,
        r: 4,
        dReason: "Bağlam incelendi",
        iReason: "Yönlendirme yapıldı",
        rReason: "Testler çalıştırıldı",
      })
      .expect(200);
    await request(app)
      .post(`/api/ai-records/${created.body.id}/submit`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(200);
    return created.body.id as string;
  }

  it("TC-43 / Y2: başka ekibin üyesi kaydı inceleyemez (404), kayıt değişmez (T6, IDOR)", async () => {
    const ctx = await createContext("TC-43 ekibi");
    const other = await createContext("TC-43 yabancı ekip");
    const recordId = await pendingRecord(ctx);

    const denied = await request(app)
      .post(`/api/ai-records/${recordId}/review`)
      .set("Cookie", cookieFor(other.member.id))
      .send({ decision: "approve" })
      .expect(404);
    expect(denied.body.code).toBe("NOT_FOUND");

    const unchanged = await request(app)
      .get(`/api/ai-records/${recordId}`)
      .set("Cookie", cookieFor(ctx.member.id))
      .expect(200);
    expect(unchanged.body).toMatchObject({
      status: "pending_review",
      reviewerId: null,
    });
  });

  it("TC-44 / Y4: kayıt sahibi olmayan lider kaydı onaylar (FR-10)", async () => {
    const ctx = await createContext("TC-44 ekibi");
    const recordId = await pendingRecord(ctx);

    const approved = await request(app)
      .post(`/api/ai-records/${recordId}/review`)
      .set("Cookie", cookieFor(ctx.lead.id))
      .send({ decision: "approve" })
      .expect(200);
    expect(approved.body).toMatchObject({
      status: "approved",
      reviewerId: ctx.lead.id,
      reviewComment: null,
    });
  });
});

/**
 * TC-45 / Y8 (F4-04): güncellemeden sonra kayıt okunamazsa 404 döner.
 * API'de kayıt silme ucu olmadığı için bu savunmacı dal yalnız sahte Db ile çalıştırılabilir.
 * Sahte Db, reviewRecord'un dokunduğu tabloları (AiRecord, Membership, AuditLog) ve transaction'ı taklit eder.
 */
describe("reviewRecord savunmacı dal (birim, test DB gerekmez)", () => {
  function vanishingRecordDb() {
    const record = {
      id: "kayit-1",
      teamId: "ekip-1",
      ownerId: "sahip",
      status: "pending_review",
      warnings: [],
      reviewerId: null,
      reviewComment: null,
    };
    const calls = { reads: 0, updates: 0, audits: 0 };
    const orm = {
      public: {
        AiRecord: {
          select: () => ({
            where: () => ({
              // 1. okuma: visibleRecord; 2. okuma: güncellemeden sonra (kayıt kaybolmuş).
              first: async () => (++calls.reads === 1 ? record : null),
            }),
          }),
          where: () => ({
            update: async () => {
              calls.updates++;
            },
          }),
        },
        Membership: {
          select: () => ({
            where: () => ({ first: async () => ({ role: "member" }) }),
          }),
        },
        AuditLog: {
          create: async () => {
            calls.audits++;
          },
        },
      },
    };
    const db = {
      orm,
      transaction: async (fn: (tx: { orm: typeof orm }) => Promise<unknown>) =>
        fn({ orm }),
    };
    return { db: db as unknown as Db, calls };
  }

  it("TC-45 / Y8: güncellemeden sonra kaybolan kayıt 404 NOT_FOUND ile bildirilir", async () => {
    const { db, calls } = vanishingRecordDb();
    const service = createPrismaAiRecordService(db);

    const error = await service
      .reviewRecord("inceleyen", "kayit-1", { decision: "approve" })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND" });
    expect(calls).toEqual({ reads: 2, updates: 1, audits: 1 });
  });
});
