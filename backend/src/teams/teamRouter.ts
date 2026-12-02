import { Router } from "express";
import { sessionUserId } from "../auth/session.js";
import { HttpError } from "../http/errors.js";
import type { InviteService } from "./inviteService.js";
import type { TeamService } from "./teamService.js";

export function createTeamRouter(
  teams: TeamService,
  invites?: InviteService
): Router {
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

  if (invites) {
    router.post("/teams/:teamId/invites", async (req, res) => {
      const { role } = req.body as { role: "member" | "evaluator" };
      const invite = await invites.createInvite(
        sessionUserId(req),
        req.params.teamId,
        role
      );
      res.status(201).json(invite);
    });

    router.post("/invites/:token/accept", async (req, res) => {
      const userId = sessionUserId(req);
      const teamId = await invites.acceptInvite(userId, req.params.token);
      const team = await teams.getTeam(userId, teamId);
      if (!team) throw new Error("Katılınan ekip okunamadı.");
      res.status(200).json(team);
    });
  }

  return router;
}
