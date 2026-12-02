import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../../prisma/db.js";
import { createApp } from "../app.js";
import { SESSION_COOKIE, signSession } from "../auth/session.js";
import { createPrismaUserRepository } from "../auth/userRepository.js";
import type { AppConfig } from "../config.js";
import { createPrismaHistoryService } from "../records/historyService.js";
import { createPrismaAiRecordService } from "../records/recordService.js";
import { createPrismaTaskService } from "../tasks/taskService.js";
import {
  averageOf,
  buildContributions,
  createPrismaDashboardService,
} from "./dashboardService.js";
import { createPrismaTeamService } from "./teamService.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const SECRET = "test-anahtari-en-az-otuz-iki-karakter-uzunlukta";
const CONFIG: AppConfig = {
  jwtSecret: SECRET,
  secureCookies: false,
  trustProxy: false,
};

const RECORD_INPUT = {
  tool: "claude",
  purpose: "Pano ve geçmiş testleri için kayıt",
  prompt: "Kontratı incele",
  outputSummary: "Taslak",
  humanIntervention: "Yetki kontrolleri elle eklendi",
  verificationEvidence: "Testler çalıştırıldı",
};

function scoreBody(d: number, i: number, r: number) {
  return {
    d,
    i,
    r,
    dReason: "Bağlam",
    iReason: "Yönlendirme",
    rReason: "Doğrulama",
  };
}

describe("Pano hesabı (birim, FR-12)", () => {
  it("TC-34a: ortalama bir ondalığa yuvarlanır; puan yoksa null", () => {
    expect(averageOf([])).toBeNull();
    expect(averageOf([51, 29])).toBe(40);
    expect(averageOf([51, 28])).toBe(39.5);
    expect(averageOf([1, 2, 2])).toBe(1.7);
  });

  it("TC-34b: değerlendirici listelenmez; her kayıt sayılır, ortalamaya yalnız onaylı ve puanlı kayıt girer; veto 0 olarak girer", () => {
    const rows = buildContributions({
      members: [
        { userId: "u-cem", name: "Cem", role: "member" },
        { userId: "u-ayse", name: "Ayşe", role: "lead" },
        { userId: "u-eval", name: "Değerlendirici", role: "evaluator" },
      ],
      assignments: [
        { taskId: "t1", userId: "u-cem" },
        { taskId: "t2", userId: "u-cem" },
        { taskId: "t1", userId: "u-eval" },
      ],
      records: [
        { id: "r1", ownerId: "u-cem", status: "approved" },
        { id: "r2", ownerId: "u-cem", status: "approved" },
        { id: "r3", ownerId: "u-cem", status: "draft" },
        { id: "r4", ownerId: "u-cem", status: "pending_review" },
      ],
      dirPercentByRecord: new Map([
        ["r1", 80],
        ["r2", 0],
        ["r4", 50],
      ]),
    });
    expect(rows).toEqual([
      {
        userId: "u-ayse",
        name: "Ayşe",
        taskCount: 0,
        recordCount: 0,
        averageDirPercent: null,
      },
      {
        userId: "u-cem",
        name: "Cem",
        taskCount: 2,
        recordCount: 4,
        // (80 + 0) / 2: onay bekleyen r4 (50) ve puansız r3 ortalamaya girmez
        averageDirPercent: 40,
      },
    ]);
  });
});

describe.runIf(TEST_DATABASE_URL)(
  "Pano, geçmiş ve Değerlendirici yetkisi (test DB)",
  () => {
    const db = createDb(TEST_DATABASE_URL ?? "postgresql://atlandi");
    const users = createPrismaUserRepository(db);
    const app = createApp({
      config: CONFIG,
      users,
      teams: createPrismaTeamService(db),
      tasks: createPrismaTaskService(db),
      records: createPrismaAiRecordService(db),
      insights: {
        dashboard: createPrismaDashboardService(db),
        history: createPrismaHistoryService(db),
      },
      validateResponses: true,
    });
    const createdUserIds: string[] = [];
    const createdTeamIds: string[] = [];
    const cookieFor = (userId: string) =>
      `${SESSION_COOKIE}=${signSession(userId, SECRET)}`;

    async function createUser(name: string) {
      const user = await users.create({
        name,
        email: `insight-test-${randomUUID()}@ornek.edu.tr`,
        passwordHash: "test-parola-ozeti",
      });
      createdUserIds.push(user.id);
      return user;
    }

    async function post(
      path: string,
      userId: string,
      body: object,
      status: number
    ) {
      return request(app)
        .post(path)
        .set("Cookie", cookieFor(userId))
        .send(body)
        .expect(status);
    }

    // Senaryo (beklenen değerler aşağıda elle hesaplandı):
    //   Faz 1: görev A → Burak + Cem, görev B → Burak.  Faz 2: görev C → Cem.
    //   Burak: A'da kayıt 1 (5,4,5 → Floor(0,8·100) = 80), B'de kayıt 2 (2,1,2 → Floor(3,2) = 3)
    //          ve puansız kayıt 3.  Cem: C'de kayıt 4 (4,4,4 → Floor(51,2) = 51).
    //   Kayıt 1'i Cem, kayıt 4'ü Burak onaylar; kayıt 2 taslakta kalır (ortalamaya girmez).
    let ctx: {
      teamId: string;
      phase1: string;
      phase2: string;
      lead: { id: string; name: string };
      burak: { id: string; name: string };
      cem: { id: string; name: string };
      evaluator: { id: string; name: string };
      outsider: { id: string; name: string };
      taskA: string;
      record1: string;
    };

    beforeAll(async () => {
      const lead = await createUser("Ayşe Lider");
      const burak = await createUser("Burak Üye");
      const cem = await createUser("Cem Üye");
      const evaluator = await createUser("Deniz Değerlendirici");
      const outsider = await createUser("Ece Yabancı");
      const team = await post(
        "/api/teams",
        lead.id,
        { name: "Pano ekibi", course: "Test dersi", term: "2026 Güz" },
        201
      );
      const teamId = team.body.id as string;
      createdTeamIds.push(teamId);
      for (const [user, role] of [
        [burak, "member"],
        [cem, "member"],
        [evaluator, "evaluator"],
      ] as const)
        await db.orm.public.Membership.create({
          teamId,
          userId: user.id,
          role,
        });

      const phase = (number: number) =>
        post(
          `/api/teams/${teamId}/phases`,
          lead.id,
          {
            number,
            name: `Faz ${number}`,
            startDate: "2026-11-01",
            endDate: "2026-11-30",
          },
          201
        ).then((r) => r.body.id as string);
      const phase1 = await phase(1);
      const phase2 = await phase(2);
      const task = (phaseId: string, title: string, assigneeIds: string[]) =>
        post(
          `/api/teams/${teamId}/tasks`,
          lead.id,
          { phaseId, title, assigneeIds },
          201
        ).then((r) => r.body.id as string);
      const taskA = await task(phase1, "Görev A", [burak.id, cem.id]);
      const taskB = await task(phase1, "Görev B", [burak.id]);
      const taskC = await task(phase2, "Görev C", [cem.id]);

      const record = async (
        taskId: string,
        ownerId: string,
        score?: number[]
      ) => {
        const created = await post(
          `/api/tasks/${taskId}/ai-records`,
          ownerId,
          RECORD_INPUT,
          201
        );
        if (score) {
          const [d, i, r] = score as [number, number, number];
          await request(app)
            .put(`/api/ai-records/${created.body.id}/score`)
            .set("Cookie", cookieFor(ownerId))
            .send(scoreBody(d, i, r))
            .expect(200);
        }
        return created.body.id as string;
      };
      const record1 = await record(taskA, burak.id, [5, 4, 5]);
      await record(taskB, burak.id, [2, 1, 2]);
      await record(taskB, burak.id);
      const record4 = await record(taskC, cem.id, [4, 4, 4]);
      await post(`/api/ai-records/${record1}/submit`, burak.id, {}, 200);
      await post(
        `/api/ai-records/${record1}/review`,
        cem.id,
        { decision: "approve" },
        200
      );
      await post(`/api/ai-records/${record4}/submit`, cem.id, {}, 200);
      await post(
        `/api/ai-records/${record4}/review`,
        burak.id,
        { decision: "approve" },
        200
      );

      ctx = {
        teamId,
        phase1,
        phase2,
        lead,
        burak,
        cem,
        evaluator,
        outsider,
        taskA,
        record1,
      };
    });

    afterAll(async () => {
      for (const teamId of createdTeamIds)
        await db.orm.public.Team.where({ id: teamId }).delete();
      for (const userId of createdUserIds)
        await db.orm.public.User.where({ id: userId }).delete();
      await db.close();
    });

    const dashboard = (userId: string, phaseId?: string) =>
      request(app)
        .get(`/api/teams/${ctx.teamId}/dashboard`)
        .query(phaseId ? { phaseId } : {})
        .set("Cookie", cookieFor(userId));

    const row = (
      user: { id: string; name: string },
      taskCount: number,
      recordCount: number,
      averageDirPercent: number | null
    ) => ({
      userId: user.id,
      name: user.name,
      taskCount,
      recordCount,
      averageDirPercent,
    });

    it("TC-34: pano tüm fazlarda üye başına görev, kayıt ve ortalama DIR% verir; değerlendirici listede yok", async () => {
      const response = await dashboard(ctx.lead.id).expect(200);
      expect(response.body).toEqual([
        row(ctx.lead, 0, 0, null),
        row(ctx.burak, 2, 3, 80), // yalnız onaylı kayıt 1; taslak kayıt 2 (3) ve 3 girmez
        row(ctx.cem, 2, 1, 51),
      ]);
    });

    it("TC-34 faz süzgeci: faz 1 ve faz 2 ayrı hesaplanır", async () => {
      const first = await dashboard(ctx.burak.id, ctx.phase1).expect(200);
      expect(first.body).toEqual([
        row(ctx.lead, 0, 0, null),
        row(ctx.burak, 2, 3, 80),
        row(ctx.cem, 1, 0, null),
      ]);
      const second = await dashboard(ctx.burak.id, ctx.phase2).expect(200);
      expect(second.body).toEqual([
        row(ctx.lead, 0, 0, null),
        row(ctx.burak, 0, 0, null),
        row(ctx.cem, 1, 1, 51),
      ]);
    });

    it("TC-34 izolasyon: başka ekibin kullanıcısı ve başka ekibin fazı 404 (T6)", async () => {
      const hidden = await dashboard(ctx.outsider.id).expect(404);
      expect(hidden.body.code).toBe("NOT_FOUND");
      const otherPhase = await dashboard(ctx.lead.id, randomUUID()).expect(404);
      expect(otherPhase.body.code).toBe("NOT_FOUND");
    });

    it("TC-35: geçmiş eskiden yeniye kim, ne yaptı, ne değişti döner", async () => {
      const response = await request(app)
        .get(`/api/ai-records/${ctx.record1}/history`)
        .set("Cookie", cookieFor(ctx.lead.id))
        .expect(200);
      const entries = response.body as {
        action: string;
        actorName: string;
        createdAt: string;
        changes?: object;
      }[];
      expect(entries.map((e) => [e.action, e.actorName])).toEqual([
        ["created", ctx.burak.name],
        ["scored", ctx.burak.name],
        ["submitted", ctx.burak.name],
        ["approved", ctx.cem.name],
      ]);
      expect(entries[0]?.changes).toEqual({
        status: { from: null, to: "draft" },
      });
      const times = entries.map((e) => Date.parse(e.createdAt));
      expect([...times].sort((a, b) => a - b)).toEqual(times);
    });

    it("TC-35 izolasyon: başka ekibin kullanıcısı ve olmayan kayıt 404", async () => {
      await request(app)
        .get(`/api/ai-records/${ctx.record1}/history`)
        .set("Cookie", cookieFor(ctx.outsider.id))
        .expect(404);
      await request(app)
        .get(`/api/ai-records/${randomUUID()}/history`)
        .set("Cookie", cookieFor(ctx.lead.id))
        .expect(404);
    });

    it("TC-18: Değerlendirici okuyabilir ama kayıt oluşturamaz, güncelleyemez, puanlayamaz, onaylayamaz (403)", async () => {
      const as = cookieFor(ctx.evaluator.id);
      await dashboard(ctx.evaluator.id).expect(200);
      await request(app)
        .get(`/api/ai-records/${ctx.record1}/history`)
        .set("Cookie", as)
        .expect(200);

      const create = await request(app)
        .post(`/api/tasks/${ctx.taskA}/ai-records`)
        .set("Cookie", as)
        .send(RECORD_INPUT)
        .expect(403);
      expect(create.body.code).toBe("FORBIDDEN");
      await request(app)
        .patch(`/api/ai-records/${ctx.record1}`)
        .set("Cookie", as)
        .send({ purpose: "Değerlendirici değiştirmeye çalışıyor" })
        .expect(403);
      await request(app)
        .put(`/api/ai-records/${ctx.record1}/score`)
        .set("Cookie", as)
        .send(scoreBody(1, 1, 1))
        .expect(403);
      await request(app)
        .post(`/api/ai-records/${ctx.record1}/review`)
        .set("Cookie", as)
        .send({ decision: "approve" })
        .expect(403);
    });
  }
);
