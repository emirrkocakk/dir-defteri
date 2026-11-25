import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export const AUTH_COOKIE_NAME = "session";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || "dev-secret-change-me";
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token || typeof token !== "string") {
    res.status(401).json({ code: "UNAUTHENTICATED", message: "Oturum gerekli." });
    return;
  }

  try {
    const payload = jwt.verify(token, getJwtSecret()) as {
      sub: string;
      email: string;
      name: string;
    };
    req.user = { id: payload.sub, email: payload.email, name: payload.name };
    next();
  } catch {
    res.status(401).json({ code: "UNAUTHENTICATED", message: "Gecersiz veya suresi dolmus oturum." });
  }
}