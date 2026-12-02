// prisma/db.ts kök .env dosyasını yükler (.env.example'dan kopyalanır); Docker'da değişkenler
// env_file ile gelir.
import { db } from "../prisma/db.js";
import { createApp } from "./app.js";
import { createPrismaUserRepository } from "./auth/userRepository.js";
import { loadConfig } from "./config.js";
import { createPrismaTeamService } from "./teams/teamService.js";
import { createPrismaInviteService } from "./teams/inviteService.js";
import { createPrismaTaskService } from "./tasks/taskService.js";
import { createPrismaAiRecordService } from "./records/recordService.js";
import { createPrismaDeclarationService } from "./declarations/declarationService.js";
import { createPrismaDashboardService } from "./teams/dashboardService.js";
import { createPrismaHistoryService } from "./records/historyService.js";

const config = loadConfig();
const app = createApp({
  config,
  users: createPrismaUserRepository(db),
  teams: createPrismaTeamService(db),
  invites: createPrismaInviteService(db),
  tasks: createPrismaTaskService(db),
  records: createPrismaAiRecordService(db),
  declarations: createPrismaDeclarationService(db),
  insights: {
    dashboard: createPrismaDashboardService(db),
    history: createPrismaHistoryService(db),
  },
});
const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => {
  console.log(`Backend listening on port ${port}`);
});
