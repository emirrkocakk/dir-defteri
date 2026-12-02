import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { sendError } from "../http/errors.js";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 5;

function loginKey(req: Request): string {
  const body = req.body as { email?: unknown } | undefined;
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  return `${email}|${ipKeyGenerator(req.ip ?? "")}`;
}

/**
 * Aynı e-posta + IP çifti için 15 dakikada 5 hatalı giriş; 6. denemede 429 RATE_LIMITED (T1, TC-02).
 * Başarılı girişler sayılmaz. Her uygulama örneği kendi sayacını tutar.
 * Sayaç yalnız bellekte durur; IP kalıcı olarak hiçbir yere yazılmaz (NFR-07).
 */
export function createLoginLimiter() {
  return rateLimit({
    windowMs: LOGIN_WINDOW_MS,
    limit: LOGIN_MAX_FAILURES,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: loginKey,
    handler: (_req, res) =>
      sendError(
        res,
        429,
        "RATE_LIMITED",
        "Çok fazla hatalı giriş denemesi. 15 dakika sonra tekrar deneyin."
      ),
  });
}
