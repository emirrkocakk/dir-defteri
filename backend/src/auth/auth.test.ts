import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryUserRepository } from "../../test/memoryUserRepository.js";
import { createApp } from "../app.js";
import type { AppConfig } from "../config.js";
import type { TeamService } from "../teams/teamService.js";

// Beklenen değerler openapi.yaml (auth uçları, Error şeması), FR-01, T1/T2, ADR-004 ve TC-02'den
// elle çıkarılmıştır.

const SECRET = "test-anahtari-en-az-otuz-iki-karakter-uzunlukta";
const CONFIG: AppConfig = {
  jwtSecret: SECRET,
  secureCookies: false,
  trustProxy: false,
};

const unusedTeams: TeamService = {
  listTeams: async () => [],
  createTeam: async () => {
    throw new Error("Ekip servisi bu testte kullanılmıyor.");
  },
  getTeam: async () => null,
  listPhases: async () => null,
  createPhase: async () => {
    throw new Error("Ekip servisi bu testte kullanılmıyor.");
  },
};

const PASSWORD = "Parola12"; // tam 8 karakter: kontrattaki alt sınır
const ALICE = {
  name: "Deniz Test",
  email: "deniz@ornek.edu.tr",
  password: PASSWORD,
};

function setup(config: AppConfig = CONFIG) {
  const users = createMemoryUserRepository();
  const app = createApp({
    config,
    users,
    teams: unusedTeams,
    validateResponses: true,
  });
  return { app, users };
}

async function registered(config: AppConfig = CONFIG) {
  const ctx = setup(config);
  await request(ctx.app).post("/api/auth/register").send(ALICE).expect(201);
  return ctx;
}

function sessionCookie(res: request.Response): string {
  const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  const cookie = cookies.find((c) => c.startsWith("session="));
  if (!cookie) throw new Error("session çerezi yok");
  return cookie;
}

const login = (
  app: Parameters<typeof request>[0],
  password: string,
  email = ALICE.email
) => request(app).post("/api/auth/login").send({ email, password });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("POST /api/auth/register (UC-01, FR-01)", () => {
  it("201 ile kullanıcıyı döner; parola özeti bcrypt maliyet 12, yanıtta yok, oturum açılmaz", async () => {
    const { app, users } = setup();

    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...ALICE, email: "Deniz@Ornek.EDU.tr" });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: "Deniz Test",
      email: "deniz@ornek.edu.tr",
    });
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect(users.all()[0].passwordHash).toMatch(/^\$2[aby]\$12\$/);
  });

  it("öğrenci numarası verildiyse yanıtta döner", async () => {
    const { app } = setup();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...ALICE, studentNo: "200000001" });
    expect(res.status).toBe(201);
    expect(res.body.studentNo).toBe("200000001");
  });

  it("aynı e-posta (büyük/küçük harf farkıyla) 409 EMAIL_TAKEN", async () => {
    const { app } = await registered();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...ALICE, email: "DENIZ@ornek.edu.tr" });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      code: "EMAIL_TAKEN",
      message: expect.any(String),
    });
  });

  it.each([
    {
      name: "7 karakterlik parola",
      body: { ...ALICE, password: "Parola1" },
      field: "password",
    },
    {
      name: "geçersiz e-posta",
      body: { ...ALICE, email: "deniz" },
      field: "email",
    },
    { name: "boş ad", body: { ...ALICE, name: "" }, field: "name" },
    {
      name: "eksik parola",
      body: { name: ALICE.name, email: ALICE.email },
      field: "password",
    },
  ])("$name → 422 VALIDATION_ERROR ($field)", async ({ body, field }) => {
    const { app, users } = setup();
    const res = await request(app).post("/api/auth/register").send(body);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_ERROR");
    expect(res.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })])
    );
    expect(users.all()).toHaveLength(0);
  });

  it("istemciden gelen rol alanı kabul edilmez (422)", async () => {
    const { app } = setup();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...ALICE, role: "lead" });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });

  it("bozuk JSON gövde 422 VALIDATION_ERROR", async () => {
    const { app } = setup();
    const res = await request(app)
      .post("/api/auth/register")
      .set("Content-Type", "application/json")
      .send("{bozuk");
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });
});

describe("POST /api/auth/login (UC-01, T1, T2)", () => {
  it("200 ile kullanıcıyı döner ve httpOnly, SameSite=Lax, 1 saatlik session çerezi koyar", async () => {
    const { app } = await registered();

    const res = await login(app, PASSWORD, "DENIZ@ornek.edu.tr");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: ALICE.name, email: ALICE.email });
    const cookie = sessionCookie(res);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Max-Age=3600/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).not.toMatch(/Secure/);
  });

  it("üretim ayarında çerez Secure", async () => {
    const { app } = await registered({ ...CONFIG, secureCookies: true });
    const res = await login(app, PASSWORD);
    expect(sessionCookie(res)).toMatch(/Secure/);
  });

  it("hatalı parola ile var olmayan e-posta aynı 401 yanıtını verir", async () => {
    const { app } = await registered();

    const wrongPassword = await login(app, "YanlisParola");
    const unknownEmail = await login(app, PASSWORD, "yok@ornek.edu.tr");

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual({
      code: "UNAUTHENTICATED",
      message: expect.any(String),
    });
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(wrongPassword.headers["set-cookie"]).toBeUndefined();
  });

  it("eksik parola 422 VALIDATION_ERROR", async () => {
    const { app } = setup();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: ALICE.email });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });
});

describe("TC-02: giriş hız sınırı (e-posta + IP, 5 hatalı deneme / 15 dk)", () => {
  it("5 hatalı denemeden sonra 6. deneme, parola doğru olsa da 429 RATE_LIMITED", async () => {
    const { app } = await registered();

    for (let attempt = 1; attempt <= 5; attempt++) {
      expect((await login(app, "YanlisParola")).status).toBe(401);
    }
    const sixth = await login(app, PASSWORD);

    expect(sixth.status).toBe(429);
    expect(sixth.body).toEqual({
      code: "RATE_LIMITED",
      message: expect.any(String),
    });
    expect(sixth.headers["set-cookie"]).toBeUndefined();
  });

  it("sınır e-posta başınadır: aynı IP'den başka hesap girebilir", async () => {
    const { app } = await registered();
    await request(app)
      .post("/api/auth/register")
      .send({ ...ALICE, email: "ikinci@ornek.edu.tr" })
      .expect(201);

    for (let attempt = 1; attempt <= 5; attempt++)
      await login(app, "YanlisParola");

    expect((await login(app, PASSWORD, "ikinci@ornek.edu.tr")).status).toBe(
      200
    );
  });

  it("başarılı giriş sayılmaz: 4 hatalı + 1 başarılı + 1 hatalı denemede hâlâ 401", async () => {
    const { app } = await registered();

    for (let attempt = 1; attempt <= 4; attempt++)
      await login(app, "YanlisParola");
    expect((await login(app, PASSWORD)).status).toBe(200);

    expect((await login(app, "YanlisParola")).status).toBe(401);
  });

  it("15 dakika sonra tekrar denenebilir", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { app } = await registered();

    for (let attempt = 1; attempt <= 5; attempt++)
      await login(app, "YanlisParola");
    expect((await login(app, PASSWORD)).status).toBe(429);

    vi.setSystemTime(Date.now() + 15 * 60 * 1000 + 1000);

    expect((await login(app, PASSWORD)).status).toBe(200);
  });
});

describe("GET /api/auth/me ve POST /api/auth/logout", () => {
  it("geçerli oturumla kullanıcıyı döner", async () => {
    const { app } = await registered();
    const agent = request.agent(app);
    await agent
      .post("/api/auth/login")
      .send({ email: ALICE.email, password: PASSWORD })
      .expect(200);

    const me = await agent.get("/api/auth/me");

    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ name: ALICE.name, email: ALICE.email });
  });

  it.each([
    { name: "çerez yok", cookie: undefined },
    { name: "bozuk belirteç", cookie: "session=bozuk" },
    {
      name: "başka anahtarla imzalı",
      cookie: `session=${jwt.sign({}, "x".repeat(40), { subject: "u" })}`,
    },
    {
      name: "süresi dolmuş",
      cookie: `session=${jwt.sign({ exp: Math.floor(Date.now() / 1000) - 60 }, SECRET, { subject: "u" })}`,
    },
  ])("$name → 401 UNAUTHENTICATED", async ({ cookie }) => {
    const { app } = await registered();
    const req = request(app).get("/api/auth/me");
    const res = await (cookie ? req.set("Cookie", cookie) : req);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      code: "UNAUTHENTICATED",
      message: expect.any(String),
    });
  });

  it("geçerli imzalı ama silinmiş kullanıcıya ait belirteç 401", async () => {
    const { app } = setup();
    const token = jwt.sign({}, SECRET, {
      subject: "0b6f1c2e-6a0e-4d5e-9c11-2f3b4a5d6e01",
    });
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `session=${token}`);
    expect(res.status).toBe(401);
  });

  it("çıkış 204 döner, çerezi siler; sonra /me 401", async () => {
    const { app } = await registered();
    const agent = request.agent(app);
    await agent
      .post("/api/auth/login")
      .send({ email: ALICE.email, password: PASSWORD })
      .expect(200);

    const logout = await agent.post("/api/auth/logout");

    expect(logout.status).toBe(204);
    expect(sessionCookie(logout)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("oturumsuz çıkış 401", async () => {
    const { app } = setup();
    expect((await request(app).post("/api/auth/logout")).status).toBe(401);
  });
});

describe("Güvenlik ve kontrat", () => {
  it("parola hiçbir yanıtta ve logda görünmez", async () => {
    const logs = [
      vi.spyOn(console, "log"),
      vi.spyOn(console, "info"),
      vi.spyOn(console, "warn"),
      vi.spyOn(console, "error"),
    ];
    const { app } = setup();
    const agent = request.agent(app);

    const responses = [
      await agent.post("/api/auth/register").send(ALICE),
      await agent
        .post("/api/auth/login")
        .send({ email: ALICE.email, password: PASSWORD }),
      await agent.get("/api/auth/me"),
      await agent
        .post("/api/auth/login")
        .send({ email: ALICE.email, password: "YanlisParola" }),
    ];

    for (const res of responses) {
      expect(res.text).not.toContain(PASSWORD);
      expect(res.text).not.toContain("YanlisParola");
      expect(res.text).not.toMatch(/passwordHash|\$2[aby]\$/);
    }
    const logged = logs
      .flatMap((spy) => spy.mock.calls.flat().map(String))
      .join("\n");
    expect(logged).not.toContain(PASSWORD);
    expect(logged).not.toContain("YanlisParola");
  });

  it("kontratta korumalı uçlar oturum olmadan 401 (güvenlik varsayılan olarak açık)", async () => {
    const { app } = setup();
    const res = await request(app).get("/api/teams");
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHENTICATED");
  });

  it("kontratta olmayan /api yolu 404 NOT_FOUND", async () => {
    const { app } = setup();
    const res = await request(app).get("/api/yok");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      code: "NOT_FOUND",
      message: expect.any(String),
    });
  });

  it("/health oturumsuz çalışır", async () => {
    const { app } = setup();
    expect((await request(app).get("/health")).body).toEqual({ status: "ok" });
  });
});
