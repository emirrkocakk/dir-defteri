import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "./auth/authRouter.js";

export const app = express();

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);