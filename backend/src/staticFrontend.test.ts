import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createMemoryUserRepository } from "../test/memoryUserRepository.js";
import { createApp } from "./app.js";
import type { TeamService } from "./teams/teamService.js";

// Devreye alma (NFR-06, F4-02): Docker imajında backend derlenmiş frontend'i de sunar.
// Beklenenler: dosya varsa olduğu gibi döner; React yönlendiricisinin adresleri index.html'e düşer;
// /api altı hiçbir zaman index.html'e düşmez (kontrattaki 404 / 401 yanıtları korunur).

const INDEX = "<!doctype html><title>DIR Defteri</title>";
const dir = mkdtempSync(path.join(tmpdir(), "dir-static-"));
writeFileSync(path.join(dir, "index.html"), INDEX);
writeFileSync(path.join(dir, "app.js"), "console.log('ok')");
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const unusedTeams: TeamService = {
  listTeams: async () => [],
  createTeam: async () => {
    throw new Error("Bu testte kullanılmıyor.");
  },
  getTeam: async () => null,
  listPhases: async () => null,
  createPhase: async () => {
    throw new Error("Bu testte kullanılmıyor.");
  },
};

function setup(staticDir?: string) {
  return createApp({
    config: {
      jwtSecret: "test-anahtari-en-az-otuz-iki-karakter-uzunlukta",
      secureCookies: false,
      trustProxy: false,
      ...(staticDir ? { staticDir } : {}),
    },
    users: createMemoryUserRepository(),
    teams: unusedTeams,
  });
}

describe("frontend sunumu (STATIC_DIR)", () => {
  it("kök adres index.html döner", async () => {
    const res = await request(setup(dir)).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toBe(INDEX);
  });

  it("var olan dosya olduğu gibi döner", async () => {
    const res = await request(setup(dir)).get("/app.js");
    expect(res.status).toBe(200);
    expect(res.text).toBe("console.log('ok')");
  });

  it("arayüz adresi (ör. /ekip/123) sayfa yenilenince index.html'e düşer", async () => {
    const res = await request(setup(dir)).get("/ekip/123");
    expect(res.status).toBe(200);
    expect(res.text).toBe(INDEX);
  });

  it("/api altındaki bilinmeyen adres index.html'e düşmez, oturumsuz istek 401 olarak kalır", async () => {
    const res = await request(setup(dir)).get("/api/bilinmeyen");
    expect(res.text).not.toBe(INDEX);
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("arayüz güvenlik başlıklarıyla gelir: iframe'e alınamaz, yalnız kendi kökeninden betik", async () => {
    const res = await request(setup(dir)).get("/");
    const csp = res.headers["content-security-policy"];
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["referrer-policy"]).toBe("no-referrer");
  });

  it("API yanıtları da aynı başlıkları taşır", async () => {
    const res = await request(setup(dir)).get("/api/auth/me");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
  });

  it("STATIC_DIR yoksa arayüz sunulmaz", async () => {
    const res = await request(setup()).get("/");
    expect(res.status).toBe(404);
  });
});
