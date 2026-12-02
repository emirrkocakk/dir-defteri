import { existsSync } from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import express, { type Request } from "express";
import * as OpenApiValidator from "express-openapi-validator";
import helmet from "helmet";
import { createAuthRouter } from "./auth/authRouter.js";
import { SESSION_COOKIE, verifySession } from "./auth/session.js";
import type { UserRepository } from "./auth/userRepository.js";
import type { AppConfig } from "./config.js";
import { errorHandler, sendError } from "./http/errors.js";
import { createTeamRouter } from "./teams/teamRouter.js";
import type { TeamService } from "./teams/teamService.js";
import type { InviteService } from "./teams/inviteService.js";
import { createTaskRouter } from "./tasks/taskRouter.js";
import type { TaskService } from "./tasks/taskService.js";
import { createAiRecordRouter } from "./records/recordRouter.js";
import type { AiRecordService } from "./records/recordService.js";
import { createDeclarationRouter } from "./declarations/declarationRouter.js";
import type { DeclarationService } from "./declarations/declarationService.js";
import { createInsightRouter } from "./teams/dashboardRouter.js";
import type { DashboardService } from "./teams/dashboardService.js";
import type { HistoryService } from "./records/historyService.js";

export interface AppDependencies {
  config: AppConfig;
  users: UserRepository;
  teams: TeamService;
  /** Davet uçları (UC-01, FR-02); verilmezse uçlar bağlanmaz. */
  invites?: InviteService;
  /** Görev uçları (UC-02); verilmezse uçlar bağlanmaz (görev kullanmayan testler). */
  tasks?: TaskService;
  /** YZ kayıtları ve DIR puanlama uçları (UC-03/04). */
  records?: AiRecordService;
  /** DIR beyanı dışa aktarma uçları (UC-06). */
  declarations?: DeclarationService;
  /** Ekip panosu (UC-07, FR-12) ve kayıt geçmişi (FR-14); ikisi birlikte verilir. */
  insights?: { dashboard: DashboardService; history: HistoryService };
  /** Yanıtları da kontrata karşı doğrula (testlerde açık; sapma 500 olarak yakalanır). */
  validateResponses?: boolean;
}

/** Kontrat repo kökündedir; Docker'da /openapi.yaml olarak bağlanır (docker-compose.yml). */
function openApiPath(): string {
  const candidates = [
    process.env.OPENAPI_PATH,
    path.resolve(__dirname, "../../openapi.yaml"),
    path.resolve(__dirname, "../../../openapi.yaml"),
  ];
  const found = candidates.find(
    (p): p is string => Boolean(p) && existsSync(p as string)
  );
  if (!found)
    throw new Error("openapi.yaml bulunamadı; OPENAPI_PATH ile yolunu verin.");
  return found;
}

/**
 * Güvenlik başlıkları (T6/T9, #46 incelemesi). Arayüz yalnız kendi kökeninden betik, stil ve
 * bağlantı kullanır (Vite çıktısında satır içi betik yok); başka sitede iframe'e alınamaz
 * (frame-ancestors 'none' + X-Frame-Options: DENY → clickjacking).
 */
function securityHeaders() {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: "deny" },
    referrerPolicy: { policy: "no-referrer" },
  });
}

/**
 * Derlenmiş frontend'i sunar. /api dışındaki bilinmeyen GET istekleri index.html'e düşer; böylece
 * React yönlendiricisinin adresleri (ör. /ekip/...) sayfa yenilenince de açılır.
 */
function serveFrontend(app: express.Express, staticDir: string) {
  const root = path.resolve(staticDir);
  app.use(express.static(root, { index: "index.html" }));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) return next();
    res.sendFile(path.join(root, "index.html"));
  });
}

export function createApp({
  config,
  users,
  teams,
  invites,
  tasks,
  records,
  declarations,
  insights,
  validateResponses = false,
}: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(securityHeaders());
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // openapi.yaml tek doğruluk kaynağı: /api altındaki her istek (ve testlerde her yanıt) kontrata
  // göre doğrulanır. Güvenlik varsayılan olarak açıktır: kontratta `security: []` yazmayan her uç
  // geçerli oturum çerezi ister.
  app.use(
    OpenApiValidator.middleware({
      apiSpec: openApiPath(),
      validateRequests: true,
      validateResponses,
      validateSecurity: {
        handlers: {
          cookieAuth: (req: Request) => {
            const userId = verifySession(
              req.cookies?.[SESSION_COOKIE],
              config.jwtSecret
            );
            if (userId) req.userId = userId;
            return userId !== null;
          },
        },
      },
    })
  );

  app.use("/api/auth", createAuthRouter({ users, ...config }));
  app.use("/api", createTeamRouter(teams, invites));
  if (tasks) app.use("/api", createTaskRouter(tasks));
  if (records) app.use("/api", createAiRecordRouter(records));
  if (declarations) app.use("/api", createDeclarationRouter(declarations));
  if (insights)
    app.use("/api", createInsightRouter(insights.dashboard, insights.history));

  app.use("/api", (_req, res) =>
    sendError(res, 404, "NOT_FOUND", "Kaynak bulunamadı.")
  );
  if (config.staticDir) serveFrontend(app, config.staticDir);
  app.use(errorHandler);

  return app;
}
