import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../app";
import { userStore } from "./userStore";

describe("TC-02: /auth kimlik dogrulama akisi", () => {
  beforeEach(() => {
    userStore.clear();
  });

  it("kayit -> /me -> cikis -> /me (401) -> giris akisini dogrular", async () => {
    const agent = request.agent(app);

    const regRes = await agent
      .post("/auth/register")
      .send({ email: "test@example.com", password: "Password123!", name: "Emir Test" });
    expect(regRes.status).toBe(201);
    expect(regRes.headers["set-cookie"]?.[0]).toContain("session=");
    expect(regRes.body.user.email).toBe("test@example.com");

    const meRes = await agent.get("/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe("test@example.com");

    const logoutRes = await agent.post("/auth/logout");
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get("/auth/me");
    expect(meAfterLogout.status).toBe(401);
    expect(meAfterLogout.body.code).toBe("UNAUTHENTICATED");

    const loginRes = await agent
      .post("/auth/login")
      .send({ email: "test@example.com", password: "Password123!" });
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers["set-cookie"]?.[0]).toContain("session=");
  });

  it("mukerrer e-posta kaydinda 409 EMAIL_TAKEN doner", async () => {
    await request(app)
      .post("/auth/register")
      .send({ email: "dup@example.com", password: "Password123!", name: "Ilk Kullanici" });

    const res = await request(app)
      .post("/auth/register")
      .send({ email: "dup@example.com", password: "Password123!", name: "Ikinci Kullanici" });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("EMAIL_TAKEN");
  });

  it("yanlis parolada 401 UNAUTHENTICATED doner", async () => {
    await request(app)
      .post("/auth/register")
      .send({ email: "wrong@example.com", password: "Password123!", name: "Test Kullanici" });

    const res = await request(app)
      .post("/auth/login")
      .send({ email: "wrong@example.com", password: "WrongPassword!" });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHENTICATED");
  });

  it("gecersiz kayit isteginde 422 VALIDATION_ERROR doner", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ email: "gecersiz-mail", password: "123", name: "A" });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });
});