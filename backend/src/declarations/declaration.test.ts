import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { SESSION_COOKIE, signSession } from "../auth/session.js";
import type { AppConfig } from "../config.js";
import { HttpError } from "../http/errors.js";
import type { TeamService } from "../teams/teamService.js";
import { createMemoryUserRepository } from "../../test/memoryUserRepository.js";
import {
  classifyPhaseRecords,
  renderMarkdownDeclaration,
  sanitizeText,
  type DeclarationRecord,
  type PhaseDeclarationData,
} from "./declarationFormatter.js";
import type { DeclarationService } from "./declarationService.js";

// Beklenen değerler openapi.yaml (/declaration/summary, /declaration), UC-06, FR-11, R-08, R-17,
// R-20, T9, T10, TC-15 ve TC-22'den elle çıkarılmıştır.

const SECRET = "test-anahtari-en-az-otuz-iki-karakter-uzunlukta";
const CONFIG: AppConfig = {
  jwtSecret: SECRET,
  secureCookies: false,
  trustProxy: false,
};

const TEAM_ID = "10000000-0000-4000-8000-000000000001";
const PHASE_ID = "30000000-0000-4000-8000-000000000001";
const LEAD_ID = "20000000-0000-4000-8000-000000000001";
const MEMBER_ID = "20000000-0000-4000-8000-000000000002";
const OUTSIDER_ID = "20000000-0000-4000-8000-000000000099";

function cookieFor(userId: string): string {
  return `${SESSION_COOKIE}=${signSession(userId, SECRET)}`;
}

function makeRecord(overrides: Partial<DeclarationRecord>): DeclarationRecord {
  return {
    id: "50000000-0000-4000-8000-000000000001",
    taskId: "40000000-0000-4000-8000-000000000001",
    ownerId: LEAD_ID,
    ownerName: "Deniz Lider",
    tool: "claude",
    toolOther: null,
    purpose: "Test üretimi",
    prompt: "Birim test senaryoları öner.",
    outputSummary: "3 test senaryosu önerildi.",
    humanIntervention: "Sınır değerleri gereksinimden elle hesaplandı.",
    verificationEvidence: "vitest ile 30/30 test geçti.",
    status: "approved",
    warnings: [],
    score: {
      d: 4,
      i: 4,
      r: 4,
      dReason: "Kapsam ve kısıtlar net verildi.",
      iReason: "Öneri gözden geçirilip değiştirildi.",
      rReason: "Birim testlerle doğrulandı.",
      dirPercent: 51,
      vetoed: false,
    },
    ...overrides,
  };
}

function makeMultiMemberPhaseData(): PhaseDeclarationData {
  return {
    team: {
      id: TEAM_ID,
      name: "Kalite Ekibi",
      course: "Yazılım Kalite Standartları",
      term: "2026 Güz",
    },
    phase: {
      id: PHASE_ID,
      number: 3,
      name: "Mimari ve Kodlama",
      startDate: "2026-11-01",
      endDate: "2026-11-30",
    },
    members: [
      { userId: LEAD_ID, name: "Deniz Lider", role: "lead" },
      { userId: MEMBER_ID, name: "Ege Üye", role: "member" },
    ],
    tasks: [
      {
        id: "40000000-0000-4000-8000-000000000001",
        title: "DIR hesaplama modülü",
        highRisk: true,
        noAiUsed: false,
        records: [
          makeRecord({
            id: "50000000-0000-4000-8000-000000000001",
            purpose: "Onaylı kayıt 1",
            tool: "claude",
            status: "approved",
          }),
          makeRecord({
            id: "50000000-0000-4000-8000-000000000002",
            purpose: "Onaylı kayıt 2",
            tool: "copilot",
            status: "approved",
          }),
          makeRecord({
            id: "50000000-0000-4000-8000-000000000003",
            purpose: "Onaylı kayıt 3 (vetolu)",
            tool: "gemini",
            status: "approved",
            warnings: ["VETO_LOW_REVIEW"],
            score: {
              d: 5,
              i: 5,
              r: 3,
              dReason: "Net kapsam",
              iReason: "Düzenlendi",
              rReason: "Yetersiz doğrulama",
              dirPercent: 0,
              vetoed: true,
            },
          }),
          makeRecord({
            id: "50000000-0000-4000-8000-000000000004",
            purpose: "Bekleyen gizli kayıt — beyana girmemeli",
            tool: "chatgpt",
            status: "pending_review",
          }),
        ],
      },
      {
        id: "40000000-0000-4000-8000-000000000002",
        title: "Elle çizilen mimari diyagram",
        highRisk: false,
        noAiUsed: true,
        records: [],
      },
    ],
  };
}

function makeStubTeamService(): TeamService {
  const notImplemented = () => {
    throw new Error("Bu testte kullanılmaz");
  };
  return {
    listTeams: notImplemented,
    createTeam: notImplemented,
    getTeam: notImplemented,
    listPhases: notImplemented,
    createPhase: notImplemented,
  };
}

function createFakeDeclarationService(
  data: PhaseDeclarationData
): DeclarationService {
  function assertAuthorized(userId: string, teamId: string, phaseId: string) {
    if (teamId !== data.team.id || phaseId !== data.phase.id) {
      throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    }
    const member = data.members.find((m) => m.userId === userId);
    if (!member) {
      throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    }
    if (member.role !== "lead") {
      throw new HttpError(
        403,
        "FORBIDDEN",
        "Yalnızca ekip lideri DIR beyanı dışa aktarabilir."
      );
    }
  }

  return {
    async getSummary(userId, teamId, phaseId) {
      assertAuthorized(userId, teamId, phaseId);
      return classifyPhaseRecords(data).summary;
    },
    async exportMarkdown(userId, teamId, phaseId) {
      assertAuthorized(userId, teamId, phaseId);
      return renderMarkdownDeclaration(data);
    },
  };
}

describe("T9: DOMPurify ile zararlı girdi temizliği", () => {
  it("script, img onerror ve iframe etiketlerini çıktıdan temizler", () => {
    expect(sanitizeText("<script>alert('xss')</script>Güvenli metin")).toBe(
      "Güvenli metin"
    );
    expect(sanitizeText('<img src="x" onerror="alert(1)">Kanıt')).toBe("Kanıt");
    expect(
      sanitizeText('<iframe src="http://169.254.169.254"></iframe>Özet')
    ).toBe("Özet");
  });

  it("Markdown beyan çıktısında zararlı HTML/script kalmaz", () => {
    const data = makeMultiMemberPhaseData();
    data.tasks[0].title = '<script>alert(1)</script>Güvenli Görev';
    data.tasks[0].records[0].prompt =
      '<img src=x onerror=alert("xss")>Temiz komut';
    data.tasks[0].records[0].score!.dReason =
      "<svg onload=alert(1)></svg>Gerekçe metni";

    const { markdown } = renderMarkdownDeclaration(data);

    expect(markdown).not.toContain("<script");
    expect(markdown).not.toContain("<img");
    expect(markdown).not.toContain("onerror=");
    expect(markdown).not.toContain("<svg");
    expect(markdown).toContain("Güvenli Görev");
    expect(markdown).toContain("Temiz komut");
    expect(markdown).toContain("Gerekçe metni");
  });
});

describe("TC-15 & TC-22: DIR V2 Markdown beyanı ve API kontratı", () => {
  it("TC-15: 3 onaylı + 1 bekleyen kayıt; yalnız 3 onaylı beyanda, X-Pending-Records=1 ve V2 başlıkları var", async () => {
    const data = makeMultiMemberPhaseData();
    const app = createApp({
      config: CONFIG,
      users: createMemoryUserRepository(),
      teams: makeStubTeamService(),
      declarations: createFakeDeclarationService(data),
      validateResponses: true,
    });

    const summaryRes = await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration/summary?phaseId=${PHASE_ID}`)
      .set("Cookie", cookieFor(LEAD_ID))
      .expect(200);

    expect(summaryRes.body).toEqual({
      approved: 3,
      pending: 1,
      unreviewedIncluded: 0,
      noAiTasks: 1,
    });

    const exportRes = await request(app)
      .get(
        `/api/teams/${TEAM_ID}/declaration?phaseId=${PHASE_ID}&format=markdown`
      )
      .set("Cookie", cookieFor(LEAD_ID))
      .expect(200);

    expect(exportRes.headers["content-type"]).toContain("text/markdown");
    expect(exportRes.headers["x-pending-records"]).toBe("1");
    expect(exportRes.headers["content-disposition"]).toContain(
      'filename="dir-beyani-faz-3.md"'
    );

    const md = exportRes.text;
    // V2 şablon başlıkları (R-20, UC-06)
    expect(md).toContain("# DIR (Yapay Zeka) Kullanım Beyanı");
    expect(md).toContain("## İş / Görev 1 için DIR Beyanı");
    expect(md).toContain("### Süreç Özeti");
    expect(md).toContain("### D / I / R Gerekçeleri");
    expect(md).toContain("### Skor ve Bant");
    expect(md).toContain("## Kullanılan YZ Araçları (Kaynakça)");
    expect(md).toContain("## Öğrenme Soruları");
    expect(md).toContain("## Taahhütname");

    // 3 onaylı kayıt dahil, 1 bekleyen hariç + uyarı
    expect(md).toContain("Onaylı kayıt 1");
    expect(md).toContain("Onaylı kayıt 2");
    expect(md).toContain("Onaylı kayıt 3 (vetolu)");
    expect(md).toContain("VETO_LOW_REVIEW");
    expect(md).not.toContain("Bekleyen gizli kayıt");
    expect(md).toContain("beyana dahil edilmeyen 1 bekleyen kayıt vardır");

    // "YZ kullanılmadı" görevi (FR-06, R-04)
    expect(md).toContain("Bu görevde YZ kullanılmamıştır.");
    expect(md).toContain("uygulanmaz");
  });

  it("TC-22 (R-08, R-17): tek üyeli ekipte 1 bekleyen kayıt 'onaysız' etiketiyle beyana girer", async () => {
    const soloData: PhaseDeclarationData = {
      team: {
        id: TEAM_ID,
        name: "Tek Kişilik Ekip",
        course: "Yazılım Kalite Standartları",
        term: "2026 Güz",
      },
      phase: {
        id: PHASE_ID,
        number: 1,
        name: "Başlangıç",
        startDate: "2026-10-01",
        endDate: "2026-10-31",
      },
      members: [
        { userId: LEAD_ID, name: "Deniz Lider", role: "lead" },
        {
          userId: "20000000-0000-4000-8000-000000000005",
          name: "Dr. Değerlendirici",
          role: "evaluator",
        },
      ],
      tasks: [
        {
          id: "40000000-0000-4000-8000-000000000010",
          title: "Tek üyeli görev",
          highRisk: false,
          noAiUsed: false,
          records: [
            makeRecord({
              id: "50000000-0000-4000-8000-000000000010",
              ownerId: LEAD_ID,
              purpose: "Tek üye bekleyen kaydı",
              status: "pending_review",
            }),
          ],
        },
      ],
    };

    const app = createApp({
      config: CONFIG,
      users: createMemoryUserRepository(),
      teams: makeStubTeamService(),
      declarations: createFakeDeclarationService(soloData),
      validateResponses: true,
    });

    const summaryRes = await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration/summary?phaseId=${PHASE_ID}`)
      .set("Cookie", cookieFor(LEAD_ID))
      .expect(200);

    expect(summaryRes.body).toEqual({
      approved: 0,
      pending: 0,
      unreviewedIncluded: 1,
      noAiTasks: 0,
    });

    const exportRes = await request(app)
      .get(
        `/api/teams/${TEAM_ID}/declaration?phaseId=${PHASE_ID}&format=markdown`
      )
      .set("Cookie", cookieFor(LEAD_ID))
      .expect(200);

    expect(exportRes.headers["x-pending-records"]).toBe("0");
    expect(exportRes.text).toContain("Tek üye bekleyen kaydı");
    expect(exportRes.text).toContain("onaysız");
  });

  it("yetki ve kontrat kontrolleri: oturumsuz 401, üye olmayan 404 (T6), lider olmayan 403, pdf 422", async () => {
    const data = makeMultiMemberPhaseData();
    const app = createApp({
      config: CONFIG,
      users: createMemoryUserRepository(),
      teams: makeStubTeamService(),
      declarations: createFakeDeclarationService(data),
      validateResponses: true,
    });

    await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration/summary?phaseId=${PHASE_ID}`)
      .expect(401);

    const outsiderRes = await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration/summary?phaseId=${PHASE_ID}`)
      .set("Cookie", cookieFor(OUTSIDER_ID))
      .expect(404);
    expect(outsiderRes.body.code).toBe("NOT_FOUND");

    const memberRes = await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration/summary?phaseId=${PHASE_ID}`)
      .set("Cookie", cookieFor(MEMBER_ID))
      .expect(403);
    expect(memberRes.body.code).toBe("FORBIDDEN");

    const pdfRes = await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration?phaseId=${PHASE_ID}&format=pdf`)
      .set("Cookie", cookieFor(LEAD_ID))
      .expect(422);
    expect(pdfRes.body.code).toBe("VALIDATION_ERROR");

    const invalidFormatRes = await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration?phaseId=${PHASE_ID}&format=html`)
      .set("Cookie", cookieFor(LEAD_ID))
      .expect(422);
    expect(invalidFormatRes.body.code).toBe("VALIDATION_ERROR");
  });
});
