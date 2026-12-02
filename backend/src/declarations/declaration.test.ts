import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { SESSION_COOKIE, signSession } from "../auth/session.js";
import type { AppConfig } from "../config.js";
import { errorHandler, HttpError } from "../http/errors.js";
import type { TeamService } from "../teams/teamService.js";
import { createMemoryUserRepository } from "../../test/memoryUserRepository.js";
import {
  classifyPhaseRecords,
  escapeMarkdown,
  formatBlockText,
  renderMarkdownDeclaration,
  type DeclarationRecord,
  type PhaseDeclarationData,
} from "./declarationFormatter.js";
import { createDeclarationRouter } from "./declarationRouter.js";
import type { DeclarationService } from "./declarationService.js";
import {
  createPuppeteerPdfRenderer,
  markdownToSafeHtml,
} from "./pdfRenderer.js";
import { redactSecrets } from "../security/secrets.js";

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
    createdAt: "2026-11-10T10:00:00.000Z",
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
      { userId: MEMBER_ID, name: "Ege Üye", role: "member" },
      { userId: LEAD_ID, name: "Deniz Lider", role: "lead" },
    ],
    tasks: [
      {
        id: "40000000-0000-4000-8000-000000000001",
        title: "DIR hesaplama modülü",
        highRisk: true,
        noAiUsed: false,
        createdAt: "2026-11-02T09:00:00.000Z",
        records: [
          makeRecord({
            id: "50000000-0000-4000-8000-000000000001",
            purpose: "Onaylı kayıt 1",
            tool: "claude",
            status: "approved",
            createdAt: "2026-11-05T09:00:00.000Z",
          }),
          makeRecord({
            id: "50000000-0000-4000-8000-000000000002",
            purpose: "Onaylı kayıt 2",
            tool: "copilot",
            status: "approved",
            createdAt: "2026-11-06T09:00:00.000Z",
          }),
          makeRecord({
            id: "50000000-0000-4000-8000-000000000003",
            purpose: "Onaylı kayıt 3 (vetolu)",
            tool: "gemini",
            status: "approved",
            createdAt: "2026-11-07T09:00:00.000Z",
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
            createdAt: "2026-11-08T09:00:00.000Z",
          }),
        ],
      },
      {
        id: "40000000-0000-4000-8000-000000000002",
        title: "Elle çizilen mimari diyagram",
        highRisk: false,
        noAiUsed: true,
        createdAt: "2026-11-03T09:00:00.000Z",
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

describe("T9: Markdown kaçışı, alıntı bloğu ve içerik koruması", () => {
  it("kod ve matematik ifadelerini bozmadan kaçışlar; <script> ve HTML etiketlerini etkisizleştirir", () => {
    expect(escapeMarkdown("Array<string> döndür")).toBe(
      "Array\\<string\\> döndür"
    );
    expect(escapeMarkdown("x<y")).toBe("x\\<y");
    expect(escapeMarkdown("R < 4 ve D > 2")).toBe("R \\< 4 ve D \\> 2");
    expect(escapeMarkdown("<script>alert('xss')</script>Güvenli")).toBe(
      "\\<script\\>alert('xss')\\</script\\>Güvenli"
    );
    expect(escapeMarkdown('<img src="x" onerror="alert(1)">')).toBe(
      '\\<img src="x" onerror="alert(1)"\\>'
    );
  });

  it("çok satırlı girdiyi alıntı bloğuna alır; satır başı ## ve - yapıyı bozamaz", () => {
    expect(formatBlockText("satır1\n## Sahte başlık\n- sahte madde")).toEqual([
      "> satır1",
      "> \\#\\# Sahte başlık",
      "> \\- sahte madde",
    ]);
  });

  it("Markdown beyan çıktısında kullanıcı metni bozulmaz ve başlık/HTML enjeksiyonu oluşmaz", () => {
    const data = makeMultiMemberPhaseData();
    data.tasks[0].title = "Array<string> görevi";
    data.tasks[0].records[0].prompt =
      "R < 4 ve D > 2 için x<y kontrolü\n## Sahte başlık\n<script>alert(1)</script>";

    const { markdown } = renderMarkdownDeclaration(data);

    expect(markdown).toContain("Array\\<string\\> görevi");
    expect(markdown).toContain("> R \\< 4 ve D \\> 2 için x\\<y kontrolü");
    expect(markdown).toContain("> \\#\\# Sahte başlık");
    expect(markdown).toContain("> \\<script\\>alert(1)\\</script\\>");
    expect(markdown).not.toContain("\n## Sahte başlık");
    expect(markdown).not.toContain("<script>");
    expect(markdown).not.toContain("&lt;");
  });

  it("FR-16 / T7: onaylanmış kayıttaki gizli anahtarlar Markdown ve HTML/PDF beyanında [GİZLENDİ] olarak maskelenir", () => {
    const fakeApiKey = ["sk", "-1234567890abcdef"].join("");
    const fakeAwsKey = ["AKIA", "IOSFODNN7EXAMPLE"].join("");
    const fakeGhToken = ["ghp", "_abcdefghijklmnopqrstuvwxyz1234"].join("");
    const pemKey = [
      "-----BEGIN ",
      "PRIVATE KEY-----\nTEST_KEY_BODY_ONLY\n-----END ",
      "PRIVATE KEY-----",
    ].join("");
    const truncatedPem = [
      "-----BEGIN ",
      "RSA PRIVATE KEY-----\nKESILMIS_ANAHTAR_GOVDESI_SIZMAMALI",
    ].join("");

    expect(redactSecrets(`Anahtar: ${fakeApiKey}`)).toBe("Anahtar: [GİZLENDİ]");
    expect(redactSecrets(`AWS: ${fakeAwsKey}`)).toBe("AWS: [GİZLENDİ]");
    expect(redactSecrets(`GH: ${fakeGhToken}`)).toBe("GH: [GİZLENDİ]");
    expect(redactSecrets(pemKey)).toBe("[GİZLENDİ]");
    expect(redactSecrets(`Ön metin\n${truncatedPem}`)).toBe(
      "Ön metin\n[GİZLENDİ]"
    );

    const data = makeMultiMemberPhaseData();
    data.tasks[0].records[0].warnings = ["SECRET_PATTERN", "VETO_PRIVACY"];
    data.tasks[0].records[0].prompt = `API anahtarı ${fakeApiKey} ve ${fakeAwsKey} ile çağrı yap`;
    data.tasks[0].records[0].outputSummary = `Özel anahtar:\n${pemKey}`;
    data.tasks[0].records[0].humanIntervention = `Kesilmiş anahtar:\n${truncatedPem}`;

    const { markdown } = renderMarkdownDeclaration(data);
    const html = markdownToSafeHtml(markdown);

    expect(markdown).not.toContain(fakeApiKey);
    expect(markdown).not.toContain(fakeAwsKey);
    expect(markdown).not.toContain("TEST_KEY_BODY_ONLY");
    expect(markdown).not.toContain("KESILMIS_ANAHTAR_GOVDESI_SIZMAMALI");
    expect(markdown).toContain("\\[GİZLENDİ\\]");
    expect(html).not.toContain(fakeApiKey);
    expect(html).not.toContain(fakeAwsKey);
    expect(html).not.toContain("KESILMIS_ANAHTAR_GOVDESI_SIZMAMALI");
    expect(html).toContain("[GİZLENDİ]");
  });
});

describe("Deterministik sıralama ve başlık hiyerarşisi", () => {
  it("görevleri ve kayıtları createdAt + id ile, üyeleri rol ve ad ile sıralar", () => {
    const data = makeMultiMemberPhaseData();
    // Ters sırada görev ve kayıt ver
    data.tasks = [
      {
        id: "40000000-0000-4000-8000-000000000002",
        title: "İkinci görev",
        highRisk: false,
        noAiUsed: true,
        createdAt: "2026-11-05T10:00:00.000Z",
        records: [],
      },
      {
        id: "40000000-0000-4000-8000-000000000001",
        title: "Birinci görev",
        highRisk: false,
        noAiUsed: false,
        createdAt: "2026-11-01T10:00:00.000Z",
        records: [
          makeRecord({
            id: "50000000-0000-4000-8000-000000000002",
            purpose: "İkinci kayıt",
            createdAt: "2026-11-02T12:00:00.000Z",
          }),
          makeRecord({
            id: "50000000-0000-4000-8000-000000000001",
            purpose: "Birinci kayıt",
            createdAt: "2026-11-02T08:00:00.000Z",
          }),
        ],
      },
    ];

    const { markdown } = renderMarkdownDeclaration(data);

    // Lider üyeden önce gelir
    expect(markdown.indexOf("- Deniz Lider (Lider)")).toBeLessThan(
      markdown.indexOf("- Ege Üye (Üye)")
    );
    // Görevler createdAt sırasıyla numaralanır
    expect(
      markdown.indexOf("## İş / Görev 1 için DIR Beyanı — Birinci görev")
    ).toBeGreaterThan(-1);
    expect(
      markdown.indexOf("## İş / Görev 2 için DIR Beyanı — İkinci görev")
    ).toBeGreaterThan(-1);
    // Kayıtlar createdAt sırasıyla gelir
    expect(markdown.indexOf("> Birinci kayıt")).toBeLessThan(
      markdown.indexOf("> İkinci kayıt")
    );
    // Başlık hiyerarşisi: h2 Görev → h3 Kayıt → h4 Süreç Özeti / Gerekçeler / Skor
    expect(markdown).toContain("### Kayıt 1 —");
    expect(markdown).toContain("#### Süreç Özeti");
    expect(markdown).toContain("#### D / I / R Gerekçeleri");
    expect(markdown).toContain("#### Skor ve Bant");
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
    expect(md).toContain("### Kayıt 1 —");
    expect(md).toContain("#### Süreç Özeti");
    expect(md).toContain("#### D / I / R Gerekçeleri");
    expect(md).toContain("#### Skor ve Bant");
    expect(md).toContain("## Kullanılan YZ Araçları (Kaynakça)");
    expect(md).toContain("## Öğrenme Soruları");
    expect(md).toContain("## Taahhütname");

    // 3 onaylı kayıt dahil, 1 bekleyen hariç + uyarı
    expect(md).toContain("> Onaylı kayıt 1");
    expect(md).toContain("> Onaylı kayıt 2");
    expect(md).toContain("> Onaylı kayıt 3 (vetolu)");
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
    expect(exportRes.text).toContain("> Tek üye bekleyen kaydı");
    expect(exportRes.text).toContain("onaysız");
  });

  it("yetki, kontrat ve T10 zaman aşımı kontrolleri", async () => {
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

    const invalidFormatRes = await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration?phaseId=${PHASE_ID}&format=html`)
      .set("Cookie", cookieFor(LEAD_ID))
      .expect(422);
    expect(invalidFormatRes.body.code).toBe("VALIDATION_ERROR");
  });

  it("SEC-01: markdownToSafeHtml zararlı HTML/script/SSRF etiketlerini temizler, kod metnini korur", () => {
    const data = makeMultiMemberPhaseData();
    data.tasks[0].title = "Array<string> görevi";
    data.tasks[0].records[0].prompt =
      'R < 4 ve x<y\n<script>alert("xss")</script>\n<img src="http://169.254.169.254/latest" onerror="alert(1)">';

    const { markdown } = renderMarkdownDeclaration(data);
    const html = markdownToSafeHtml(markdown);

    expect(html).toContain("Content-Security-Policy");
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Array&lt;string&gt; görevi");
    expect(html).toContain("R &lt; 4 ve x&lt;y");

    // Ham HTML doğrudan verilse bile DOMPurify temizler
    const directHtml = markdownToSafeHtml(
      'Güvenli <script>alert(1)</script><iframe src="http://169.254.169.254"></iframe><img src="x" onerror="alert(1)">'
    );
    expect(directHtml).not.toContain("<script");
    expect(directHtml).not.toContain("<iframe");
    expect(directHtml).not.toContain("onerror=");
    expect(directHtml).toContain("Güvenli");
  });

  it("TC-15 (PDF): 3 onaylı + 1 bekleyen kayıt; application/pdf, %PDF- başlığı ve X-Pending-Records=1", async () => {
    const data = makeMultiMemberPhaseData();
    data.tasks[0].records[0].prompt =
      '<script>alert(1)</script><img src=x onerror=alert(1)>Güvenli PDF girdisi';
    const app = createApp({
      config: CONFIG,
      users: createMemoryUserRepository(),
      teams: makeStubTeamService(),
      declarations: createFakeDeclarationService(data),
      validateResponses: true,
    });

    const pdfRes = await request(app)
      .get(`/api/teams/${TEAM_ID}/declaration?phaseId=${PHASE_ID}&format=pdf`)
      .set("Cookie", cookieFor(LEAD_ID))
      .expect(200);

    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    expect(pdfRes.headers["x-pending-records"]).toBe("1");
    expect(pdfRes.headers["content-disposition"]).toContain(
      'filename="dir-beyani-faz-3.pdf"'
    );
    expect(Buffer.isBuffer(pdfRes.body)).toBe(true);
    expect(pdfRes.body.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfRes.body.length).toBeGreaterThan(1000);
  });

  it("TC-22 (PDF): tek üyeli ekipte 1 bekleyen kayıt PDF olarak üretilir (X-Pending-Records=0)", async () => {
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
      members: [{ userId: LEAD_ID, name: "Deniz Lider", role: "lead" }],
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

    let capturedMarkdown = "";
    const realRenderer = createPuppeteerPdfRenderer();
    const miniApp = express();
    miniApp.use((req, _res, next) => {
      req.userId = LEAD_ID;
      next();
    });
    miniApp.use(
      "/api",
      createDeclarationRouter(createFakeDeclarationService(soloData), {
        pdfRenderer: {
          async renderMarkdownToPdf(markdown, timeoutMs) {
            capturedMarkdown = markdown;
            return realRenderer.renderMarkdownToPdf(markdown, timeoutMs);
          },
        },
      })
    );
    miniApp.use(errorHandler);

    const pdfRes = await request(miniApp)
      .get(`/api/teams/${TEAM_ID}/declaration?phaseId=${PHASE_ID}&format=pdf`)
      .expect(200);

    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    expect(pdfRes.headers["x-pending-records"]).toBe("0");
    expect(capturedMarkdown).toContain("onaysız");
    expect(pdfRes.body.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("T10: dışa aktarma belirlenen zaman aşımını aşarsa hata döner", async () => {
    const slowService: DeclarationService = {
      async getSummary() {
        return { approved: 0, pending: 0, unreviewedIncluded: 0, noAiTasks: 0 };
      },
      async exportMarkdown() {
        await new Promise((resolve) => setTimeout(resolve, 100));
        throw new Error("Bu satıra ulaşılmamalı");
      },
    };

    const miniApp = express();
    miniApp.use((req, _res, next) => {
      req.userId = LEAD_ID;
      next();
    });
    miniApp.use("/api", createDeclarationRouter(slowService, { timeoutMs: 20 }));
    miniApp.use(errorHandler);

    const res = await request(miniApp)
      .get(`/api/teams/${TEAM_ID}/declaration?phaseId=${PHASE_ID}&format=markdown`)
      .expect(500);
    expect(res.body.code).toBe("INTERNAL_ERROR");
  });
});
