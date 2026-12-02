import { Router } from "express";
import { sessionUserId } from "../auth/session.js";
import { HttpError } from "../http/errors.js";
import type { CreateTaskInput, TaskService } from "./taskService.js";

/** Görev uçları (UC-02, FR-03, FR-04, FR-06). Yol ve gövde şeması openapi.yaml'da doğrulanır. */
export function createTaskRouter(tasks: TaskService): Router {
  const router = Router();

  router.post("/teams/:teamId/tasks", async (req, res) => {
    const task = await tasks.createTask(
      sessionUserId(req),
      req.params.teamId,
      req.body as CreateTaskInput
    );
    res.status(201).json(task);
  });

  router.get("/teams/:teamId/tasks", async (req, res) => {
    const list = await tasks.listTasks(sessionUserId(req), req.params.teamId, {
      phaseId:
        typeof req.query.phaseId === "string" ? req.query.phaseId : undefined,
      // Doğrulayıcı sorgu parametresini kontrattaki boolean tipine çevirir.
      unassigned: (req.query.unassigned as unknown) === true,
    });
    if (!list) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(list);
  });

  router.get("/tasks/:taskId", async (req, res) => {
    const task = await tasks.getTask(sessionUserId(req), req.params.taskId);
    if (!task) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(task);
  });

  router.put("/tasks/:taskId/no-ai", async (req, res) => {
    const task = await tasks.setNoAiUsed(
      sessionUserId(req),
      req.params.taskId,
      (req.body as { noAiUsed: boolean }).noAiUsed
    );
    res.status(200).json(task);
  });

  return router;
}
