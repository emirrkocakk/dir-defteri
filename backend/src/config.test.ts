import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.js";

const STRONG = "a".repeat(32);

describe("loadConfig (T2, ADR-004)", () => {
  it.each([
    { name: "JWT_SECRET yok", env: {} },
    { name: "31 karakterlik JWT_SECRET", env: { JWT_SECRET: "a".repeat(31) } },
  ])("$name → sunucu başlamaz", ({ env }) => {
    expect(() => loadConfig(env)).toThrow(/JWT_SECRET/);
  });

  it("üretimde .env.example'daki örnek anahtar reddedilir", () => {
    expect(() =>
      loadConfig({
        NODE_ENV: "production",
        JWT_SECRET: "degistir-en-az-32-karakterlik-guclu-anahtar",
      })
    ).toThrow(/örnek/);
  });

  it("geliştirmede çerez Secure değil, vekile güvenilmez", () => {
    expect(loadConfig({ JWT_SECRET: STRONG })).toEqual({
      jwtSecret: STRONG,
      secureCookies: false,
      trustProxy: false,
    });
  });

  it("STATIC_DIR verilirse frontend klasörü olarak okunur", () => {
    expect(
      loadConfig({ JWT_SECRET: STRONG, STATIC_DIR: "/app/public" }).staticDir
    ).toBe("/app/public");
  });

  it("üretimde çerez Secure; TRUST_PROXY sayı olarak okunur", () => {
    expect(
      loadConfig({
        NODE_ENV: "production",
        JWT_SECRET: STRONG,
        TRUST_PROXY: "1",
      })
    ).toEqual({
      jwtSecret: STRONG,
      secureCookies: true,
      trustProxy: 1,
    });
  });
});
