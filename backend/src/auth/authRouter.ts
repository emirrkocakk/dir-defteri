import { Router, type Request } from "express";
import { HttpError, sendError } from "../http/errors.js";
import { createLoginLimiter } from "./loginLimiter.js";
import { hashPassword, verifyPassword } from "./passwords.js";
import {
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
} from "./session.js";
import {
  EmailTakenError,
  type UserRecord,
  type UserRepository,
} from "./userRepository.js";

/** openapi.yaml → User. Parola özeti hiçbir yanıta girmez. */
function toUser({ id, name, email, studentNo }: UserRecord) {
  return studentNo ? { id, name, email, studentNo } : { id, name, email };
}

/** E-posta büyük/küçük harf duyarsız tek hesap (FR-01). */
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Oturumu güvenlik işleyicisi doğrular (app.ts → cookieAuth); burada yalnız okunur. */
function sessionUserId(req: Request): string {
  if (!req.userId)
    throw new HttpError(
      401,
      "UNAUTHENTICATED",
      "Oturum yok veya süresi dolmuş."
    );
  return req.userId;
}

interface AuthRouterOptions {
  users: UserRepository;
  jwtSecret: string;
  secureCookies: boolean;
}

/**
 * UC-01 / FR-01: kayıt, giriş, çıkış, oturumdaki kullanıcı.
 * İstek gövdeleri bu router'a gelmeden express-openapi-validator ile doğrulanmıştır.
 */
export function createAuthRouter({
  users,
  jwtSecret,
  secureCookies,
}: AuthRouterOptions): Router {
  const router = Router();
  const cookieOptions = sessionCookieOptions(secureCookies);

  router.post("/register", async (req, res) => {
    const body = req.body as {
      name: string;
      email: string;
      studentNo?: string;
      password: string;
    };
    try {
      const user = await users.create({
        name: body.name,
        email: normalizeEmail(body.email),
        ...(body.studentNo ? { studentNo: body.studentNo } : {}),
        passwordHash: await hashPassword(body.password),
      });
      res.status(201).json(toUser(user));
    } catch (error) {
      if (!(error instanceof EmailTakenError)) throw error;
      sendError(
        res,
        409,
        "EMAIL_TAKEN",
        "Bu e-posta adresiyle zaten bir hesap var."
      );
    }
  });

  router.post("/login", createLoginLimiter(), async (req, res) => {
    const body = req.body as { email: string; password: string };
    const user = await users.findByEmail(normalizeEmail(body.email));
    const valid = await verifyPassword(body.password, user?.passwordHash);

    if (!user || !valid) {
      // Hatalı e-posta ile hatalı parola aynı yanıtı verir; hesabın varlığı sızdırılmaz (T1).
      sendError(res, 401, "UNAUTHENTICATED", "E-posta veya parola hatalı.");
      return;
    }

    res.cookie(SESSION_COOKIE, signSession(user.id, jwtSecret), cookieOptions);
    res.status(200).json(toUser(user));
  });

  router.post("/logout", (req, res) => {
    sessionUserId(req);
    // Aynı niteliklerle temizlenir (ADR-004); maxAge temizlemede anlamsız olduğundan verilmez.
    res.clearCookie(SESSION_COOKIE, { ...cookieOptions, maxAge: undefined });
    res.status(204).end();
  });

  router.get("/me", async (req, res) => {
    const user = await users.findById(sessionUserId(req));
    if (!user)
      throw new HttpError(
        401,
        "UNAUTHENTICATED",
        "Oturum yok veya süresi dolmuş."
      );
    res.status(200).json(toUser(user));
  });

  return router;
}
