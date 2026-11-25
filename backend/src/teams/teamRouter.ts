import { Router } from "express";
import { sessionUserId } from "../auth/session.js";
import { HttpError } from "../http/errors.js";
import type { TeamService } from "./teamService.js";

export function createTeamRouter(teams: TeamService): Router {
  const router = Router();

  router.get("/teams", async (req, res) => {
    res.status(200).json(await teams.listTeams(sessionUserId(req)));
  });

  router.post("/teams", async (req, res) => {
    const team = await teams.createTeam(
      sessionUserId(req),
      req.body as Parameters<TeamService["createTeam"]>[1]
    );
    res.status(201).json(team);
  });

  router.get("/teams/:teamId", async (req, res) => {
    const team = await teams.getTeam(sessionUserId(req), req.params.teamId);
    if (!team) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(team);
  });

  router.get("/teams/:teamId/phases", async (req, res) => {
    const phases = await teams.listPhases(
      sessionUserId(req),
      req.params.teamId
    );
    if (!phases) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(phases);
  });

  router.post("/teams/:teamId/phases", async (req, res) => {
    const phase = await teams.createPhase(
      sessionUserId(req),
      req.params.teamId,
      req.body as Parameters<TeamService["createPhase"]>[2]
    );
    res.status(201).json(phase);
  });

  return router;
}
