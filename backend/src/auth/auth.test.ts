import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../app.js";
import { userStore } from "./userStore.js";

describe("TC-02: Auth akisi (/auth/register, login, me, logout)", () => {
  beforeEach(() => {
    userStore.clear();
  });

  it("kayit, oturum dogrulama, cikis ve tekrar giris basarili olmali", async () => {
    const agent = request.agent(app);

    const reg = await agent.post("/auth/register").send({
      email: "emir@example.com",
      password: "GucluSifre123!",
      name: "Emir Baran",
    });
    expect(reg.status).toBe(201);
    expect(reg.headers["set-cookie"]).toBeDefined();

    const me = await agent.get("/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.email).toBe("emir@example.com");

    const logout = await agent.post("/auth/logout");
    expect(logout.status).toBe(200);

    const meAfterLogout = await agent.get("/auth/me");
    expect(meAfterLogout.status).toBe(401);

    const login = await agent.post("/auth/login").send({
      email: "emir@example.com",
      password: "GucluSifre123!",
    });
    expect(login.status).toBe(200);
  });

  it("ayni e-posta ile ikinci kayitta 409 donmeli", async () => {
    await request(app).post("/auth/register").send({
      email: "dup@example.com",
      password: "GucluSifre123!",
      name: "Kullanici",
    });

    const dup = await request(app).post("/auth/register").send({
      email: "dup@example.com",
      password: "GucluSifre123!",
      name: "Kullanici 2",
    });
    expect(dup.status).toBe(409);
  });

  it("yanlis sifre ile giriste 401 donmeli", async () => {
    await request(app).post("/auth/register").send({
      email: "wrong@example.com",
      password: "GucluSifre123!",
      name: "Kullanici",
    });

    const res = await request(app).post("/auth/login").send({
      email: "wrong@example.com",
      password: "YanlisSifre!",
    });
    expect(res.status).toBe(401);
  });
});