import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { userStore } from "./userStore";
import { AUTH_COOKIE_NAME, getJwtSecret, requireAuth, type AuthRequest } from "./authMiddleware";

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email("Gecerli bir e-posta adresi girin."),
  password: z.string().min(8, "Parola en az 8 karakter olmalidir."),
  name: z.string().min(2, "Ad en az 2 karakter olmalidir.").max(80, "Ad en fazla 80 karakter olmalidir."),
});

const loginSchema = z.object({
  email: z.string().email("Gecerli bir e-posta adresi girin."),
  password: z.string().min(1, "Parola zorunludur."),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    code: "RATE_LIMITED",
    message: "Cok fazla giris denemesi. Lutfen 15 dakika sonra tekrar deneyin.",
  },
});

function setSessionCookie(res: Response, user: { id: string; email: string; name: string }): void {
  const token = jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    getJwtSecret(),
    { expiresIn: "1h" }
  );
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 1000,
  });
}

authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Gecersiz istek verisi.",
    });
    return;
  }

  const { email, password, name } = parsed.data;
  if (userStore.findByEmail(email)) {
    res.status(409).json({ code: "EMAIL_TAKEN", message: "Bu e-posta adresi zaten kayitli." });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = userStore.create({ email, name, passwordHash });
  setSessionCookie(res, user);

  res.status(201).json({ user: { id: user.id, email: user.email, name: user.name } });
});

authRouter.post("/login", loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Gecersiz istek verisi.",
    });
    return;
  }

  const { email, password } = parsed.data;
  const user = userStore.findByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ code: "UNAUTHENTICATED", message: "E-posta veya parola hatali." });
    return;
  }

  setSessionCookie(res, user);
  res.status(200).json({ user: { id: user.id, email: user.email, name: user.name } });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  res.status(200).json({ ok: true });
});

authRouter.get("/me", requireAuth, (req: AuthRequest, res) => {
  res.status(200).json({ user: req.user });
});