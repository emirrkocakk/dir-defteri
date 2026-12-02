import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createDb } from "../prisma/db.js";
import { createApp } from "./app.js";
import { SESSION_COOKIE, signSession } from "./auth/session.js";
import { createPrismaUserRepository } from "./auth/userRepository.js";
import type { AppConfig } from "./config.js";
import { createPrismaDeclarationService } from "./declarations/declarationService.js";
import { calculateDirScore, DirScoreInputError } from "./dir.js";
import { createPrismaAiRecordService } from "./records/recordService.js";
import { createPrismaTaskService } from "./tasks/taskService.js";
import {
  createPrismaInviteService,
  INVITE_TTL_MS,
  isInviteUsable,
  wouldExceedCapacity,
} from "./teams/inviteService.js";
import {
  createPrismaTeamService,
  type TeamService,
} from "./teams/teamService.js";
import { createMemoryUserRepository } from "../test/memoryUserRepository.js";

// Kara kutu testleri (F4-09, #43): TC-46 – TC-69.
// Beklenen değerler docs/gereksinimler.md, docs/guvenlik.md ve openapi.yaml'dan elle çıkarılmıştır.

const SECRET = "test-anahtari-en-az-otuz-iki-karakter-uzunlukta";
const CONFIG: AppConfig = {
  jwtSecret: SECRET,
  secureCookies: false,
  trustProxy: false,
};

function makeStubTeamService(): TeamService {
  const fail = () => {
    throw new Error("Bu birim testinde beklenmeyen çağrı");
  };
  return {
    listTeams: fail,
    createTeam: fail,
    getTeam: fail,
    listPhases: fail,
    createPhase: fail,
  };
}

function makeAuthApp() {
  const users = createMemoryUserRepository();
  const app = createApp({
    config: CONFIG,
    users,
    teams: makeStubTeamService(),
    validateResponses: true,
  });
  return { app, users };
}

describe("Kara kutu — Denklik sınıfları ve sınır değer analizi (TC-46 – TC-53)", () => {
  it("TC-46: D, I, R sınır değerleri (0, 6, 2.5, null, metin → red; 1 ve 5 → kabul)", () => {
    const base = { highRisk: false, noAiUsed: false, privacyVeto: false };
    for (const invalid of [0, 6, 2.5, null, "", "3", undefined]) {
      expect(() =>
        calculateDirScore({ ...base, d: invalid, i: 3, r: 3 })
      ).toThrow(DirScoreInputError);
      expect(() =>
        calculateDirScore({ ...base, d: 3, i: invalid, r: 3 })
      ).toThrow(DirScoreInputError);
      expect(() =>
        calculateDirScore({ ...base, d: 3, i: 3, r: invalid })
      ).toThrow(DirScoreInputError);
    }

    expect(calculateDirScore({ ...base, d: 1, i: 1, r: 1 })).toMatchObject({
      applicable: true,
      dirPercent: 0,
      band: "0-10",
    });
    expect(calculateDirScore({ ...base, d: 5, i: 5, r: 5 })).toMatchObject({
      applicable: true,
      dirPercent: 100,
      band: "61-100",
    });
  });

  it("TC-47: Parola uzunluğu sınırları (7 ve 129 → 422; 8 ve 128 → 201)", async () => {
    const { app } = makeAuthApp();

    await request(app)
      .post("/api/auth/register")
      .send({ name: "Sınır 7", email: "p7@ornek.edu.tr", password: "a".repeat(7) })
      .expect(422);

    await request(app)
      .post("/api/auth/register")
      .send({ name: "Sınır 129", email: "p129@ornek.edu.tr", password: "a".repeat(129) })
      .expect(422);

    await request(app)
      .post("/api/auth/register")
      .send({ name: "Sınır 8", email: "p8@ornek.edu.tr", password: "a".repeat(8) })
      .expect(201);

    await request(app)
      .post("/api/auth/register")
      .send({ name: "Sınır 128", email: "p128@ornek.edu.tr", password: "a".repeat(128) })
      .expect(201);
  });

  it("TC-49 (birim): Ekip üye kapasitesi sınırı (Değerlendirici üye sayısına girmez)", () => {
    expect(wouldExceedCapacity("member", 6, 7)).toBe(false);
    expect(wouldExceedCapacity("member", 7, 7)).toBe(true);
    expect(wouldExceedCapacity("evaluator", 7, 7)).toBe(false);
  });

  it("TC-50: Davet süresi sınırları (7 gün − 1 ms geçerli; tam 7 gün ve 8. gün geçersiz)", () => {
    const createdAt = new Date("2026-12-01T12:00:00.000Z");
    const expiresAt = new Date(createdAt.getTime() + INVITE_TTL_MS);

    expect(
      isInviteUsable(
        { usedAt: null, expiresAt },
        new Date(expiresAt.getTime() - 1)
      )
    ).toBe(true);
    expect(isInviteUsable({ usedAt: null, expiresAt }, expiresAt)).toBe(false);
    expect(
      isInviteUsable(
        { usedAt: null, expiresAt },
        new Date(createdAt.getTime() + 8 * 24 * 60 * 60 * 1000)
      )
    ).toBe(false);
  });

  it("TC-51: Giriş hız sınırı (5 hatalı deneme → 401; 6. deneme → 429 RATE_LIMITED)", async () => {
    const { app } = makeAuthApp();
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Hız Test", email: "hiz@ornek.edu.tr", password: "Password123!" })
      .expect(201);

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "hiz@ornek.edu.tr", password: "WrongPassword!" })
        .expect(401);
      expect(res.body.code).toBe("UNAUTHENTICATED");
    }

    const sixth = await request(app)
      .post("/api/auth/login")
      .send({ email: "hiz@ornek.edu.tr", password: "Password123!" })
      .expect(429);
    expect(sixth.body.code).toBe("RATE_LIMITED");
  });

  it("TC-52: DIR V2 bant sınırları (0/9/12/32/36/60/64/100 elle hesaplanmış)", () => {
    const base = { highRisk: false, noAiUsed: false, privacyVeto: false };
    const cases: Array<[number, number, number, number, string]> = [
      [1, 1, 1, 0, "0-10"],
      [1, 3, 4, 9, "0-10"],
      [1, 3, 5, 12, "11-35"],
      [2, 4, 5, 32, "11-35"],
      [3, 3, 5, 36, "36-60"],
      [3, 5, 5, 60, "36-60"],
      [4, 4, 5, 64, "61-100"],
      [5, 5, 5, 100, "61-100"],
    ];

    for (const [d, i, r, expectedScore, expectedBand] of cases) {
      const result = calculateDirScore({ ...base, d, i, r });
      expect(result).toEqual({
        applicable: true,
        d,
        i,
        r,
        dirPercent: expectedScore,
        band: expectedBand,
        vetoed: false,
        warnings: [],
      });
    }
  });

  it("TC-53: E-posta biçimi ve studentNo sınırları (20 kabul, 21 → 422)", async () => {
    const { app } = makeAuthApp();

    await request(app)
      .post("/api/auth/register")
      .send({ name: "Bad Mail", email: "gecersiz-eposta", password: "Password123!" })
      .expect(422);

    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Uzun No",
        email: "no21@ornek.edu.tr",
        studentNo: "1".repeat(21),
        password: "Password123!",
      })
      .expect(422);

    const ok20 = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Tam 20",
        email: "no20@ornek.edu.tr",
        studentNo: "1".repeat(20),
        password: "Password123!",
      })
      .expect(201);
    expect(ok20.body.studentNo).toBe("1".repeat(20));
  });
});

describe("Kara kutu — Karar tablosu (TC-56 – TC-60)", () => {
  it("TC-56: noAiUsed=true diğer tüm bayraklardan önceliklidir (applicable: false)", () => {
    expect(
      calculateDirScore({
        d: 1,
        i: 1,
        r: 1,
        highRisk: true,
        noAiUsed: true,
        privacyVeto: true,
      })
    ).toEqual({ applicable: false });
  });

  it("TC-57: privacyVeto=true + highRisk=true + R=3 → çifte veto, d=1, DIR%=0", () => {
    expect(
      calculateDirScore({
        d: 5,
        i: 5,
        r: 3,
        highRisk: true,
        noAiUsed: false,
        privacyVeto: true,
      })
    ).toEqual({
      applicable: true,
      d: 1,
      i: 5,
      r: 3,
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
      warnings: ["VETO_LOW_REVIEW", "VETO_PRIVACY"],
    });
  });

  it("TC-58: privacyVeto=true + highRisk=false + R=5 → yalnız gizlilik vetosu, d=1, DIR%=0", () => {
    expect(
      calculateDirScore({
        d: 4,
        i: 4,
        r: 5,
        highRisk: false,
        noAiUsed: false,
        privacyVeto: true,
      })
    ).toEqual({
      applicable: true,
      d: 1,
      i: 4,
      r: 5,
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
      warnings: ["VETO_PRIVACY"],
    });
  });

  it("TC-59: highRisk=true, privacyVeto=false → R=3 veto, R=4 normal puan", () => {
    expect(
      calculateDirScore({
        d: 5,
        i: 5,
        r: 3,
        highRisk: true,
        noAiUsed: false,
        privacyVeto: false,
      })
    ).toMatchObject({
      applicable: true,
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
      warnings: ["VETO_LOW_REVIEW"],
    });

    expect(
      calculateDirScore({
        d: 5,
        i: 5,
        r: 4,
        highRisk: true,
        noAiUsed: false,
        privacyVeto: false,
      })
    ).toMatchObject({
      applicable: true,
      dirPercent: 80,
      band: "61-100",
      vetoed: false,
      warnings: [],
    });
  });

  it("TC-60: highRisk=false, privacyVeto=false, R=3 → normal puan (4,4,3)=38, Bant 3", () => {
    expect(
      calculateDirScore({
        d: 4,
        i: 4,
        r: 3,
        highRisk: false,
        noAiUsed: false,
        privacyVeto: false,
      })
    ).toEqual({
      applicable: true,
      d: 4,
      i: 4,
      r: 3,
      dirPercent: 38,
      band: "36-60",
      vetoed: false,
      warnings: [],
    });
  });
});

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.runIf(TEST_DATABASE_URL)(
  "Kara kutu — API sınır, durum geçişi ve yetki matrisi (TC-48, TC-49, TC-54, TC-55, TC-61 – TC-69)",
  () => {
    const db = createDb(TEST_DATABASE_URL ?? "postgresql://atlandi");
    const users = createPrismaUserRepository(db);
    const app = createApp({
      config: CONFIG,
      users,
      teams: createPrismaTeamService(db),
      invites: createPrismaInviteService(db),
      tasks: createPrismaTaskService(db),
      records: createPrismaAiRecordService(db),
      declarations: createPrismaDeclarationService(db),
      validateResponses: true,
    });

    const createdUserIds: string[] = [];
    const createdTeamIds: string[] = [];

    afterAll(async () => {
      for (const teamId of createdTeamIds) {
        await db.orm.public.Team.where((t) => t.id.eq(teamId)).delete();
      }
      for (const userId of createdUserIds) {
        await db.orm.public.User.where((u) => u.id.eq(userId)).delete();
      }
      await db.close();
    });

    function cookieFor(userId: string): string {
      return `${SESSION_COOKIE}=${signSession(userId, SECRET)}`;
    }

    async function createUser(name: string) {
      const user = await users.create({
        name,
        email: `bb-${randomUUID()}@ornek.edu.tr`,
        passwordHash: "test-parola-ozeti",
      });
      createdUserIds.push(user.id);
      return user;
    }

    async function setupFullTeam(label: string) {
      const lead = await createUser(`${label} Lider`);
      const member = await createUser(`${label} Üye`);
      const evaluator = await createUser(`${label} Değerlendirici`);

      const teamRes = await request(app)
        .post("/api/teams")
        .set("Cookie", cookieFor(lead.id))
        .send({ name: label, course: "YKS", term: "2026 Güz", minMembers: 2, maxMembers: 5 })
        .expect(201);
      const teamId = teamRes.body.id as string;
      createdTeamIds.push(teamId);

      const memberInvite = await request(app)
        .post(`/api/teams/${teamId}/invites`)
        .set("Cookie", cookieFor(lead.id))
        .send({ role: "member" })
        .expect(201);
      await request(app)
        .post(`/api/invites/${memberInvite.body.token}/accept`)
        .set("Cookie", cookieFor(member.id))
        .expect(200);

      const evalInvite = await request(app)
        .post(`/api/teams/${teamId}/invites`)
        .set("Cookie", cookieFor(lead.id))
        .send({ role: "evaluator" })
        .expect(201);
      await request(app)
        .post(`/api/invites/${evalInvite.body.token}/accept`)
        .set("Cookie", cookieFor(evaluator.id))
        .expect(200);

      const phaseRes = await request(app)
        .post(`/api/teams/${teamId}/phases`)
        .set("Cookie", cookieFor(lead.id))
        .send({ number: 1, name: "Faz 1", startDate: "2026-11-01", endDate: "2026-11-30" })
        .expect(201);
      const phaseId = phaseRes.body.id as string;

      const taskRes = await request(app)
        .post(`/api/teams/${teamId}/tasks`)
        .set("Cookie", cookieFor(lead.id))
        .send({ phaseId, title: "Kara kutu görevi", assigneeIds: [lead.id, member.id] })
        .expect(201);
      const taskId = taskRes.body.id as string;

      return { lead, member, evaluator, teamId, phaseId, taskId };
    }

    const VALID_RECORD = {
      tool: "claude",
      purpose: "Kara kutu test kaydı",
      prompt: "Test senaryosu oluştur.",
      outputSummary: "Senaryo üretildi.",
      humanIntervention: "Sınır değerler eklendi.",
      verificationEvidence: "Vitest ile doğrulandı.",
    };

    const VALID_SCORE = {
      d: 4,
      i: 4,
      r: 4,
      dReason: "Kapsam net.",
      iReason: "Düzenlendi.",
      rReason: "Test edildi.",
    };

    it("TC-48 & TC-55: metin uzunluğu (10.000 kabul / 10.001 → 422) ve tool=other koşulu", async () => {
      const { lead, taskId } = await setupFullTeam("Sınır Ekip");

      await request(app)
        .post(`/api/tasks/${taskId}/ai-records`)
        .set("Cookie", cookieFor(lead.id))
        .send({ ...VALID_RECORD, prompt: "x".repeat(10_000) })
        .expect(201);

      await request(app)
        .post(`/api/tasks/${taskId}/ai-records`)
        .set("Cookie", cookieFor(lead.id))
        .send({ ...VALID_RECORD, prompt: "x".repeat(10_001) })
        .expect(422);

      await request(app)
        .post(`/api/tasks/${taskId}/ai-records`)
        .set("Cookie", cookieFor(lead.id))
        .send({ ...VALID_RECORD, tool: "other" })
        .expect(422);

      await request(app)
        .post(`/api/tasks/${taskId}/ai-records`)
        .set("Cookie", cookieFor(lead.id))
        .send({ ...VALID_RECORD, tool: "other", toolOther: "Cursor" })
        .expect(201);
    });

    it("TC-49 & TC-54 (API): ekip üye sayısı ve faz numarası/tarih sınırları", async () => {
      const lead = await createUser("Ekip Sınır Lideri");

      await request(app)
        .post("/api/teams")
        .set("Cookie", cookieFor(lead.id))
        .send({ name: "Bad Min", course: "YKS", term: "2026", minMembers: 1, maxMembers: 5 })
        .expect(422);

      await request(app)
        .post("/api/teams")
        .set("Cookie", cookieFor(lead.id))
        .send({ name: "Min>Max", course: "YKS", term: "2026", minMembers: 6, maxMembers: 5 })
        .expect(422);

      const okTeam = await request(app)
        .post("/api/teams")
        .set("Cookie", cookieFor(lead.id))
        .send({ name: "Min2Max2", course: "YKS", term: "2026", minMembers: 2, maxMembers: 2 })
        .expect(201);
      const teamId = okTeam.body.id as string;
      createdTeamIds.push(teamId);

      await request(app)
        .post(`/api/teams/${teamId}/phases`)
        .set("Cookie", cookieFor(lead.id))
        .send({ number: 0, name: "Faz 0", startDate: "2026-11-01", endDate: "2026-11-30" })
        .expect(422);

      await request(app)
        .post(`/api/teams/${teamId}/phases`)
        .set("Cookie", cookieFor(lead.id))
        .send({ number: 6, name: "Faz 6", startDate: "2026-11-01", endDate: "2026-11-30" })
        .expect(422);

      await request(app)
        .post(`/api/teams/${teamId}/phases`)
        .set("Cookie", cookieFor(lead.id))
        .send({ number: 1, name: "Ters Tarih", startDate: "2026-12-01", endDate: "2026-11-01" })
        .expect(422);

      await request(app)
        .post(`/api/teams/${teamId}/phases`)
        .set("Cookie", cookieFor(lead.id))
        .send({ number: 5, name: "Aynı Gün", startDate: "2026-12-01", endDate: "2026-12-01" })
        .expect(201);
    });

    it("TC-61 – TC-65: Durum geçişleri (geçerli akışlar, APPROVAL_RESET ve tüm geçersiz geçişler)", async () => {
      const { lead, member, taskId } = await setupFullTeam("Durum Ekibi");

      const rec = await request(app)
        .post(`/api/tasks/${taskId}/ai-records`)
        .set("Cookie", cookieFor(lead.id))
        .send(VALID_RECORD)
        .expect(201);
      const recordId = rec.body.id as string;

      // TC-64: Puansız draft submit → 409 SCORE_REQUIRED; draft review → 409 INVALID_STATUS
      const noScoreSubmit = await request(app)
        .post(`/api/ai-records/${recordId}/submit`)
        .set("Cookie", cookieFor(lead.id))
        .expect(409);
      expect(noScoreSubmit.body.code).toBe("SCORE_REQUIRED");

      const draftReview = await request(app)
        .post(`/api/ai-records/${recordId}/review`)
        .set("Cookie", cookieFor(member.id))
        .send({ decision: "approve" })
        .expect(409);
      expect(draftReview.body.code).toBe("INVALID_STATUS");

      // Puanla + submit → pending_review
      await request(app)
        .put(`/api/ai-records/${recordId}/score`)
        .set("Cookie", cookieFor(lead.id))
        .send(VALID_SCORE)
        .expect(200);
      await request(app)
        .post(`/api/ai-records/${recordId}/submit`)
        .set("Cookie", cookieFor(lead.id))
        .expect(200);

      // TC-65: pending_review tekrar submit → 409; açıklamasız request_changes → 422
      const doubleSubmit = await request(app)
        .post(`/api/ai-records/${recordId}/submit`)
        .set("Cookie", cookieFor(lead.id))
        .expect(409);
      expect(doubleSubmit.body.code).toBe("INVALID_STATUS");

      await request(app)
        .post(`/api/ai-records/${recordId}/review`)
        .set("Cookie", cookieFor(member.id))
        .send({ decision: "request_changes" })
        .expect(422);

      // TC-62: pending_review → changes_requested → (review 409) → PATCH → submit → approved
      await request(app)
        .post(`/api/ai-records/${recordId}/review`)
        .set("Cookie", cookieFor(member.id))
        .send({ decision: "request_changes", comment: "Kanıtı detaylandır." })
        .expect(200);

      const reviewOnChanges = await request(app)
        .post(`/api/ai-records/${recordId}/review`)
        .set("Cookie", cookieFor(member.id))
        .send({ decision: "approve" })
        .expect(409);
      expect(reviewOnChanges.body.code).toBe("INVALID_STATUS");

      await request(app)
        .patch(`/api/ai-records/${recordId}`)
        .set("Cookie", cookieFor(lead.id))
        .send({ verificationEvidence: "Detaylı test kanıtı eklendi." })
        .expect(200);
      await request(app)
        .post(`/api/ai-records/${recordId}/submit`)
        .set("Cookie", cookieFor(lead.id))
        .expect(200);

      // TC-61: approve → approved
      const approved = await request(app)
        .post(`/api/ai-records/${recordId}/review`)
        .set("Cookie", cookieFor(member.id))
        .send({ decision: "approve" })
        .expect(200);
      expect(approved.body.status).toBe("approved");

      // TC-64: approved üzerinde submit veya review → 409 INVALID_STATUS
      await request(app)
        .post(`/api/ai-records/${recordId}/submit`)
        .set("Cookie", cookieFor(lead.id))
        .expect(409);
      await request(app)
        .post(`/api/ai-records/${recordId}/review`)
        .set("Cookie", cookieFor(member.id))
        .send({ decision: "approve" })
        .expect(409);

      // TC-63: approved kaydı PATCH → pending_review + APPROVAL_RESET
      const resetRes = await request(app)
        .patch(`/api/ai-records/${recordId}`)
        .set("Cookie", cookieFor(lead.id))
        .send({ outputSummary: "Güncellenmiş çıktı özeti." })
        .expect(200);
      expect(resetRes.body.status).toBe("pending_review");
      expect(resetRes.body.warnings).toContain("APPROVAL_RESET");
    });

    it("TC-66 – TC-69: Rol × Uç yetki matrisi (Lider / Üye / Sahip / Değerlendirici / Başka Ekip)", async () => {
      const teamA = await setupFullTeam("Yetki Ekip A");
      const outsider = await createUser("Ekip B Kullanıcısı");

      // Kayıt oluştur (sahibi: lead), puanla ve onaya gönder
      const recRes = await request(app)
        .post(`/api/tasks/${teamA.taskId}/ai-records`)
        .set("Cookie", cookieFor(teamA.lead.id))
        .send(VALID_RECORD)
        .expect(201);
      const recordId = recRes.body.id as string;
      await request(app)
        .put(`/api/ai-records/${recordId}/score`)
        .set("Cookie", cookieFor(teamA.lead.id))
        .send(VALID_SCORE)
        .expect(200);
      await request(app)
        .post(`/api/ai-records/${recordId}/submit`)
        .set("Cookie", cookieFor(teamA.lead.id))
        .expect(200);

      // TC-66: Üye faz/davet/görev oluşturamaz → 403
      await request(app)
        .post(`/api/teams/${teamA.teamId}/phases`)
        .set("Cookie", cookieFor(teamA.member.id))
        .send({ number: 2, name: "Faz 2", startDate: "2026-12-01", endDate: "2026-12-31" })
        .expect(403);
      await request(app)
        .post(`/api/teams/${teamA.teamId}/invites`)
        .set("Cookie", cookieFor(teamA.member.id))
        .send({ role: "member" })
        .expect(403);
      await request(app)
        .post(`/api/teams/${teamA.teamId}/tasks`)
        .set("Cookie", cookieFor(teamA.member.id))
        .send({ phaseId: teamA.phaseId, title: "Yetkisiz", assigneeIds: [] })
        .expect(403);

      // TC-67: Değerlendirici salt-okunur (GET → 200, review-queue → [], tüm yazma/beyan → 403)
      await request(app)
        .get(`/api/teams/${teamA.teamId}`)
        .set("Cookie", cookieFor(teamA.evaluator.id))
        .expect(200);
      const evalQueue = await request(app)
        .get(`/api/teams/${teamA.teamId}/review-queue`)
        .set("Cookie", cookieFor(teamA.evaluator.id))
        .expect(200);
      expect(evalQueue.body).toEqual([]);

      await request(app)
        .post(`/api/tasks/${teamA.taskId}/ai-records`)
        .set("Cookie", cookieFor(teamA.evaluator.id))
        .send(VALID_RECORD)
        .expect(403);
      await request(app)
        .post(`/api/ai-records/${recordId}/review`)
        .set("Cookie", cookieFor(teamA.evaluator.id))
        .send({ decision: "approve" })
        .expect(403);
      await request(app)
        .get(`/api/teams/${teamA.teamId}/declaration/summary?phaseId=${teamA.phaseId}`)
        .set("Cookie", cookieFor(teamA.evaluator.id))
        .expect(403);

      // TC-68: Kayıt sahibi kendi kaydını onaylayamaz (403 SELF_REVIEW_FORBIDDEN); üye başkasının kaydını düzenleyemez (403)
      const selfReview = await request(app)
        .post(`/api/ai-records/${recordId}/review`)
        .set("Cookie", cookieFor(teamA.lead.id))
        .send({ decision: "approve" })
        .expect(403);
      expect(selfReview.body.code).toBe("SELF_REVIEW_FORBIDDEN");

      await request(app)
        .patch(`/api/ai-records/${recordId}`)
        .set("Cookie", cookieFor(teamA.member.id))
        .send({ purpose: "Yetkisiz düzenleme" })
        .expect(403);

      // TC-69: Başka ekip kullanıcısı (IDOR / T6) tüm kaynaklarda 404 alır
      await request(app)
        .get(`/api/teams/${teamA.teamId}`)
        .set("Cookie", cookieFor(outsider.id))
        .expect(404);
      await request(app)
        .get(`/api/teams/${teamA.teamId}/phases`)
        .set("Cookie", cookieFor(outsider.id))
        .expect(404);
      await request(app)
        .get(`/api/teams/${teamA.teamId}/tasks`)
        .set("Cookie", cookieFor(outsider.id))
        .expect(404);
      await request(app)
        .get(`/api/ai-records/${recordId}`)
        .set("Cookie", cookieFor(outsider.id))
        .expect(404);
      await request(app)
        .get(`/api/teams/${teamA.teamId}/declaration/summary?phaseId=${teamA.phaseId}`)
        .set("Cookie", cookieFor(outsider.id))
        .expect(404);
    });
  }
);
