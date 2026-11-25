import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { userStore } from "./userStore.js";
import { AUTH_COOKIE_NAME, getJwtSecret, requireAuth, type AuthRequest } from "./authMiddleware.js";

const BCRYPT_ROUNDS = 12;
const ONE_HOUR_MS = 60 * 60 * 1000;

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(80),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Cok fazla giris denemesi. 15 dakika sonra tekrar deneyin." },
});

function setSessionCookie(res: Response, userId: string, email: string): void {
  const token = jwt.sign({ userId, email }, getJwtSecret(), { expiresIn: "1h" });
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: ONE_HOUR_MS,
  });
}

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Gecersiz kayit bilgileri" });
    return;
  }

  const existing = await userStore.findByEmail(parsed.data.email);
  if (existing) {
    res.status(409).json({ error: "Bu e-posta zaten kayitli" });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_ROUNDS);
  const user = await userStore.create({
    email: parsed.data.email,
    name: parsed.data.name,
    passwordHash,
  });

  setSessionCookie(res, user.id, user.email);
  res.status(201).json({ id: user.id, email: user.email, name: user.name });
});

authRouter.post("/login", loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "E-posta ve sifre gerekli" });
    return;
  }

  const user = await userStore.findByEmail(parsed.data.email);
  const valid = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;
  if (!user || !valid) {
    res.status(401).json({ error: "E-posta veya sifre hatali" });
    return;
  }

  setSessionCookie(res, user.id, user.email);
  res.status(200).json({ id: user.id, email: user.email, name: user.name });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });
  res.status(200).json({ message: "Cikis yapildi" });
});

authRouter.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const user = await userStore.findById(req.user!.userId);
  if (!user) {
    res.status(401).json({ error: "Kullanici bulunamadi" });
    return;
  }
  res.status(200).json({ id: user.id, email: user.email, name: user.name });
});