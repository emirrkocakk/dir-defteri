import { Router } from "express";
import { sessionUserId } from "../auth/session.js";
import { HttpError } from "../http/errors.js";
import type {
  AiRecordService,
  CreateAiRecordInput,
  ReviewAiRecordInput,
  ScoreAiRecordInput,
  UpdateAiRecordInput,
} from "./recordService.js";

export function createAiRecordRouter(records: AiRecordService): Router {
  const router = Router();

  router.post("/tasks/:taskId/ai-records", async (req, res) => {
    const record = await records.createRecord(
      sessionUserId(req),
      req.params.taskId,
      req.body as CreateAiRecordInput
    );
    res.status(201).json(record);
  });

  router.get("/tasks/:taskId/ai-records", async (req, res) => {
    const list = await records.listTaskRecords(
      sessionUserId(req),
      req.params.taskId
    );
    if (!list) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(list);
  });

  router.get("/ai-records/:recordId", async (req, res) => {
    const record = await records.getRecord(
      sessionUserId(req),
      req.params.recordId
    );
    if (!record) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(record);
  });

  router.patch("/ai-records/:recordId", async (req, res) => {
    const record = await records.updateRecord(
      sessionUserId(req),
      req.params.recordId,
      req.body as UpdateAiRecordInput
    );
    res.status(200).json(record);
  });

  router.put("/ai-records/:recordId/score", async (req, res) => {
    const record = await records.scoreRecord(
      sessionUserId(req),
      req.params.recordId,
      req.body as ScoreAiRecordInput
    );
    res.status(200).json(record);
  });

  router.post("/ai-records/:recordId/submit", async (req, res) => {
    const record = await records.submitRecord(
      sessionUserId(req),
      req.params.recordId
    );
    res.status(200).json(record);
  });

  router.post("/ai-records/:recordId/review", async (req, res) => {
    const record = await records.reviewRecord(
      sessionUserId(req),
      req.params.recordId,
      req.body as ReviewAiRecordInput
    );
    res.status(200).json(record);
  });

  router.get("/teams/:teamId/review-queue", async (req, res) => {
    const queue = await records.getReviewQueue(
      sessionUserId(req),
      req.params.teamId
    );
    if (!queue) throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
    res.status(200).json(queue);
  });

  return router;
}
