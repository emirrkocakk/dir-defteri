import { existsSync } from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import express, { type Request } from "express";
import * as OpenApiValidator from "express-openapi-validator";
import { createAuthRouter } from "./auth/authRouter.js";
import { SESSION_COOKIE, verifySession } from "./auth/session.js";
import type { UserRepository } from "./auth/userRepository.js";
import type { AppConfig } from "./config.js";
import { errorHandler, sendError } from "./http/errors.js";
import { createTeamRouter } from "./teams/teamRouter.js";
import type { TeamService } from "./teams/teamService.js";
import { createTaskRouter } from "./tasks/taskRouter.js";
import type { TaskService } from "./tasks/taskService.js";
import { createAiRecordRouter } from "./records/recordRouter.js";
import type { AiRecordService } from "./records/recordService.js";
import { createDeclarationRouter } from "./declarations/declarationRouter.js";
import type { DeclarationService } from "./declarations/declarationService.js";

export interface AppDependencies {
  config: AppConfig;
  users: UserRepository;
  teams: TeamService;
  /** Görev uçları (UC-02); verilmezse uçlar bağlanmaz (görev kullanmayan testler). */
  tasks?: TaskService;
  /** YZ kayıtları ve DIR puanlama uçları (UC-03/04). */
  records?: AiRecordService;
  /** DIR beyanı dışa aktarma uçları (UC-06). */
  declarations?: DeclarationService;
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
  tasks,
  records,
  declarations,
  validateResponses = false,
}: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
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
  app.use("/api", createTeamRouter(teams));
  if (tasks) app.use("/api", createTaskRouter(tasks));
  if (records) app.use("/api", createAiRecordRouter(records));
  if (declarations) app.use("/api", createDeclarationRouter(declarations));

  app.use("/api", (_req, res) =>
    sendError(res, 404, "NOT_FOUND", "Kaynak bulunamadı.")
  );
  if (config.staticDir) serveFrontend(app, config.staticDir);
  app.use(errorHandler);

  return app;
}
