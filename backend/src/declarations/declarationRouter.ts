import { Router } from "express";
import rateLimit from "express-rate-limit";
import { sessionUserId } from "../auth/session.js";
import { HttpError } from "../http/errors.js";
import type { DeclarationService } from "./declarationService.js";
import {
  createPuppeteerPdfRenderer,
  type PdfRenderer,
} from "./pdfRenderer.js";

const EXPORT_WINDOW_MS = 15 * 60 * 1000;
const EXPORT_MAX_REQUESTS = 30;
const EXPORT_TIMEOUT_MS = 30_000;

export interface DeclarationRouterOptions {
  maxExportsPerWindow?: number;
  timeoutMs?: number;
  pdfRenderer?: PdfRenderer;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(
        new HttpError(
          500,
          "INTERNAL_ERROR",
          "Dışa aktarma işlemi zaman aşımına uğradı."
        )
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function createDeclarationRouter(
  declarations: DeclarationService,
  options: DeclarationRouterOptions = {}
): Router {
  const router = Router();
  const timeoutMs = options.timeoutMs ?? EXPORT_TIMEOUT_MS;
  const pdfRenderer = options.pdfRenderer ?? createPuppeteerPdfRenderer();

  // T10: Dışa aktarma ucu kullanıcı başına hız sınırı ve 30 sn zaman aşımıyla korunur.
  const exportLimiter = rateLimit({
    windowMs: EXPORT_WINDOW_MS,
    limit: options.maxExportsPerWindow ?? EXPORT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => sessionUserId(req),
    handler: (_req, res) => {
      res.status(429).json({
        code: "RATE_LIMITED",
        message: "Çok fazla dışa aktarma isteği. Lütfen daha sonra tekrar deneyin.",
      });
    },
  });

  router.get("/teams/:teamId/declaration/summary", async (req, res) => {
    const phaseId = String(req.query.phaseId ?? "");
    const summary = await declarations.getSummary(
      sessionUserId(req),
      String(req.params.teamId),
      phaseId
    );
    res.status(200).json(summary);
  });

  router.get("/teams/:teamId/declaration", exportLimiter, async (req, res) => {
    const phaseId = String(req.query.phaseId ?? "");
    const format = String(req.query.format ?? "");
    const userId = sessionUserId(req);
    const teamId = String(req.params.teamId);

    if (format === "pdf") {
      const { exported, pdf } = await withTimeout(
        (async () => {
          const mdExport = await declarations.exportMarkdown(
            userId,
            teamId,
            phaseId
          );
          const buffer = await pdfRenderer.renderMarkdownToPdf(
            mdExport.markdown,
            timeoutMs
          );
          return { exported: mdExport, pdf: buffer };
        })(),
        timeoutMs
      );

      const pdfFilename = exported.filename.replace(/\.md$/, ".pdf");
      res.setHeader("X-Pending-Records", String(exported.summary.pending));
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${pdfFilename}"`
      );
      res.type("application/pdf").status(200).send(pdf);
      return;
    }

    const exported = await withTimeout(
      declarations.exportMarkdown(userId, teamId, phaseId),
      timeoutMs
    );

    res.setHeader("X-Pending-Records", String(exported.summary.pending));
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${exported.filename}"`
    );
    res.type("text/markdown; charset=utf-8").status(200).send(exported.markdown);
  });

  return router;
}
