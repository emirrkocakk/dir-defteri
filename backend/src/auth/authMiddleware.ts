import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export const AUTH_COOKIE_NAME = "dir_session";

export interface AuthPayload {
  userId: string;
  email: string;
}

export interface AuthRequest extends Request {
  user?: AuthPayload;
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || "dev-fallback-secret-en-az-32-karakter";
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: "Oturum bulunamadi" });
    return;
  }

  try {
    const payload = jwt.verify(token, getJwtSecret()) as AuthPayload;
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: "Gecersiz veya suresi dolmus oturum" });
  }
}