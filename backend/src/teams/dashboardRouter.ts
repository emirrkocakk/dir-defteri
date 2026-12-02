import { Router } from "express";
import { sessionUserId } from "../auth/session.js";
import { HttpError } from "../http/errors.js";
import type { HistoryService } from "../records/historyService.js";
import type { DashboardService } from "./dashboardService.js";

/** Ekip panosu (UC-07, FR-12) ve kayıt geçmişi (FR-14): salt okunur uçlar. */
export function createInsightRouter(
  dashboard: DashboardService,
  history: HistoryService
): Router {
  const router = Router();

  router.get("/teams/:teamId/dashboard", async (req, res) => {
    const phaseId =
      typeof req.query.phaseId === "string" ? req.query.phaseId : undefined;
    const rows = await dashboard.getDashboard(
      sessionUserId(req),
      req.params.teamId,
      phaseId
    );
    if (!rows) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(rows);
  });

  router.get("/ai-records/:recordId/history", async (req, res) => {
    const entries = await history.getHistory(
      sessionUserId(req),
      req.params.recordId
    );
    if (!entries) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(entries);
  });

  return router;
}
