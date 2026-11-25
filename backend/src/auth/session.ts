import type { CookieOptions } from "express";
import type { Request } from "express";
import jwt from "jsonwebtoken";
import { HttpError } from "../http/errors.js";

/** Çerez adı openapi.yaml → securitySchemes.cookieAuth ile aynı olmalı. */
export const SESSION_COOKIE = "session";
export const SESSION_TTL_SECONDS = 60 * 60;

/** httpOnly + SameSite=Lax + 1 saat; Secure üretimde (T2, ADR-004). */
export function sessionCookieOptions(secure: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS * 1000,
  };
}

/** JWT yalnız kullanıcı kimliğini taşır; rol ve üyelik her istekte veritabanından okunur. */
export function signSession(userId: string, secret: string): string {
  return jwt.sign({}, secret, {
    subject: userId,
    expiresIn: SESSION_TTL_SECONDS,
    algorithm: "HS256",
  });
}

/** Geçerli belirteçte kullanıcı kimliğini, aksi halde (imza, süre, biçim) null döner. */
export function verifySession(token: unknown, secret: string): string | null {
  if (typeof token !== "string" || token === "") return null;
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    return typeof payload === "object" && typeof payload.sub === "string"
      ? payload.sub
      : null;
  } catch {
    return null;
  }
}

export function sessionUserId(req: Request): string {
  if (!req.userId)
    throw new HttpError(
      401,
      "UNAUTHENTICATED",
      "Oturum yok veya süresi dolmuş."
    );
  return req.userId;
}
