import { db } from "./db.js";

const teams = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    name: "Sentetik Takim 1",
    course: "Yazilim Muhendisligi",
    term: "2025-2026 Guz",
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    name: "Sentetik Takim 2",
    course: "Yazilim Muhendisligi",
    term: "2025-2026 Guz",
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    name: "Sentetik Takim 3",
    course: "Yazilim Muhendisligi",
    term: "2025-2026 Guz",
  },
] as const;

const users = [
  { id: "20000000-0000-4000-8000-000000000001", name: "Test Kullanici 01" },
  { id: "20000000-0000-4000-8000-000000000002", name: "Test Kullanici 02" },
  { id: "20000000-0000-4000-8000-000000000003", name: "Test Kullanici 03" },
  { id: "20000000-0000-4000-8000-000000000004", name: "Test Kullanici 04" },
  { id: "20000000-0000-4000-8000-000000000005", name: "Test Kullanici 05" },
  { id: "20000000-0000-4000-8000-000000000006", name: "Test Kullanici 06" },
  { id: "20000000-0000-4000-8000-000000000007", name: "Test Kullanici 07" },
  { id: "20000000-0000-4000-8000-000000000008", name: "Test Kullanici 08" },
] as const;

const memberships = [
  { teamId: teams[0].id, userId: users[0].id, role: "lead" },
  { teamId: teams[0].id, userId: users[1].id, role: "member" },
  { teamId: teams[0].id, userId: users[2].id, role: "member" },
  { teamId: teams[1].id, userId: users[3].id, role: "lead" },
  { teamId: teams[1].id, userId: users[4].id, role: "member" },
  { teamId: teams[1].id, userId: users[5].id, role: "member" },
  { teamId: teams[2].id, userId: users[6].id, role: "lead" },
  { teamId: teams[2].id, userId: users[7].id, role: "member" },
] as const;

const phases = teams.map((team, index) => ({
  id: `30000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  teamId: team.id,
  number: 1,
  name: "Baslangic",
  startDate: "2025-09-01",
  endDate: "2026-01-31",
}));

const tasks = Array.from({ length: 20 }, (_, index) => {
  const teamIndex = index < 7 ? 0 : index < 14 ? 1 : 2;
  const team = teams[teamIndex];
  const teamMembers = memberships.filter(
    (membership) => membership.teamId === team.id
  );
  const owner = teamMembers[index % teamMembers.length];

  return {
    id: `40000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    teamId: team.id,
    phaseId: phases[teamIndex].id,
    title: `Sentetik gorev ${index + 1}`,
    description: "Seed verisi; gercek kisi veya proje bilgisi icermez.",
    dueDate: "2025-12-15",
    highRisk: false,
    noAiUsed: false,
    ownerId: owner.userId,
  };
});

const records = tasks.map((task, index) => ({
  id: `50000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  taskId: task.id,
  teamId: task.teamId,
  ownerId: task.ownerId,
  tool: (["claude", "chatgpt", "copilot", "gemini"] as const)[index % 4],
  purpose: `Sentetik kullanim amaci ${index + 1}`,
  prompt: "Sentetik test girdisi.",
  outputSummary: "Sentetik test ciktisi.",
  humanIntervention: "Cikti incelendi ve duzenlendi.",
  verificationEvidence: "Sonuc yerel testlerle kontrol edildi.",
  status: "draft" as const,
  privacyVeto: false,
  warnings: [],
}));

/**
 * Demo hesaplarının ortak parolası: "12345678" (README → Demo hesapları).
 * Yalnız yerel geliştirme içindir; seed staging'de çalıştırılmaz. Bilinen parola olduğu için
 * seed herkese açık bir ortamda çalıştırılmamalıdır.
 */
const seededPasswordHash =
  "$2b$12$thuB6iMrGB9IL0ypGBPDj.oo39SEUOqij8xrY/ef2xkO6794Pm6WG";

async function seedDatabase(): Promise<void> {
  try {
    for (const team of teams) {
      await db.orm.public.Team.upsert({
        create: team,
        update: {
          name: team.name,
          course: team.course,
          term: team.term,
        },
      });
    }

    for (const [index, user] of users.entries()) {
      await db.orm.public.User.upsert({
        create: {
          ...user,
          email: `seed.user${String(index + 1).padStart(2, "0")}@dir-defteri.example`,
          passwordHash: seededPasswordHash,
        },
        update: {
          name: user.name,
          email: `seed.user${String(index + 1).padStart(2, "0")}@dir-defteri.example`,
          // Seed yeniden çalışınca parola da sıfırlanır; eski parolalı veritabanları da güncellenir.
          passwordHash: seededPasswordHash,
        },
      });
    }

    for (const membership of memberships) {
      await db.orm.public.Membership.upsert({
        create: membership,
        update: { role: membership.role },
      });
    }

    for (const phase of phases) {
      await db.orm.public.Phase.upsert({
        create: phase,
        update: {
          number: phase.number,
          name: phase.name,
          startDate: phase.startDate,
          endDate: phase.endDate,
        },
      });
    }

    for (const task of tasks) {
      const { ownerId, ...taskData } = task;

      await db.orm.public.Task.upsert({
        create: taskData,
        update: {
          phaseId: task.phaseId,
          title: task.title,
          description: task.description,
          dueDate: task.dueDate,
          highRisk: task.highRisk,
          noAiUsed: task.noAiUsed,
        },
      });

      await db.orm.public.TaskAssignee.upsert({
        create: {
          taskId: task.id,
          teamId: task.teamId,
          userId: ownerId,
        },
        update: {},
      });
    }

    for (const record of records) {
      await db.orm.public.AiRecord.upsert({
        create: record,
        update: {
          tool: record.tool,
          purpose: record.purpose,
          prompt: record.prompt,
          outputSummary: record.outputSummary,
          humanIntervention: record.humanIntervention,
          verificationEvidence: record.verificationEvidence,
          status: record.status,
          privacyVeto: record.privacyVeto,
          warnings: record.warnings,
        },
      });
    }

    console.log("Seed complete: 3 teams, 8 users, 20 tasks, 20 AI records.");
  } finally {
    await db.close();
  }
}

seedDatabase().catch((error: unknown) => {
  console.error("Seed failed:", error);
  process.exitCode = 1;
});
