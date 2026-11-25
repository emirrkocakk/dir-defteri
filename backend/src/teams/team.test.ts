import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createDb } from "../../prisma/db.js";
import { createApp } from "../app.js";
import { SESSION_COOKIE, signSession } from "../auth/session.js";
import { createPrismaUserRepository } from "../auth/userRepository.js";
import type { AppConfig } from "../config.js";
import { createPrismaTeamService } from "./teamService.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const SECRET = "test-anahtari-en-az-otuz-iki-karakter-uzunlukta";
const CONFIG: AppConfig = {
  jwtSecret: SECRET,
  secureCookies: false,
  trustProxy: false,
};

describe.runIf(TEST_DATABASE_URL)("Ekip ve faz uçları (test DB)", () => {
  const db = createDb(TEST_DATABASE_URL ?? "postgresql://atlandi");
  const users = createPrismaUserRepository(db);
  const teams = createPrismaTeamService(db);
  const app = createApp({ config: CONFIG, users, teams, validateResponses: true });
  const createdUserIds: string[] = [];
  const createdTeamIds: string[] = [];

  afterAll(async () => {
    for (const teamId of createdTeamIds) {
      await db.orm.public.Team.where((team) => team.id.eq(teamId)).delete();
    }
    for (const userId of createdUserIds) {
      await db.orm.public.User.where((user) => user.id.eq(userId)).delete();
    }
    await db.close();
  });

  async function createUser(name: string) {
    const user = await users.create({
      name,
      email: `team-test-${randomUUID()}@ornek.edu.tr`,
      passwordHash: "test-parola-ozeti",
    });
    createdUserIds.push(user.id);
    return user;
  }

  function cookieFor(userId: string): string {
    return `${SESSION_COOKIE}=${signSession(userId, SECRET)}`;
  }

  async function createTeam(userId: string, name: string) {
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", cookieFor(userId))
      .send({ name, course: "Test dersi", term: "2026 Güz" })
      .expect(201);
    createdTeamIds.push(response.body.id);
    return response.body;
  }

  it("oluşturucuyu lider yapar, üyelik rolünü listeler ve eksik ekip uyarısı döner", async () => {
    const user = await createUser("Ekip Lideri");
    const created = await createTeam(user.id, "İlk ekip");

    expect(created).toMatchObject({
      name: "İlk ekip",
      minMembers: 5,
      maxMembers: 7,
      members: [{ userId: user.id, name: user.name, role: "lead" }],
      warnings: ["TEAM_INCOMPLETE"],
    });

    const list = await request(app)
      .get("/api/teams")
      .set("Cookie", cookieFor(user.id))
      .expect(200);
    expect(list.body).toEqual([
      {
        id: created.id,
        name: "İlk ekip",
        course: "Test dersi",
        term: "2026 Güz",
        myRole: "lead",
      },
    ]);

    await request(app)
      .get(`/api/teams/${created.id}`)
      .set("Cookie", cookieFor(user.id))
      .expect(200);
  });

  it("başka ekibin ekibini ve fazlarını üyelik olmadan 404 ile gizler (TC-16)", async () => {
    const userA = await createUser("Ekip A üyesi");
    const userB = await createUser("Ekip B lideri");
    const teamA = await createTeam(userA.id, "Ekip A");
    const teamB = await createTeam(userB.id, "Ekip B");
    const phase = await request(app)
      .post(`/api/teams/${teamB.id}/phases`)
      .set("Cookie", cookieFor(userB.id))
      .send({
        number: 1,
        name: "Başlangıç",
        startDate: "2026-09-01",
        endDate: "2027-01-31",
      })
      .expect(201);

    const hiddenTeam = await request(app)
      .get(`/api/teams/${teamB.id}`)
      .set("Cookie", cookieFor(userA.id))
      .expect(404);
    expect(hiddenTeam.body.code).toBe("NOT_FOUND");
    expect(hiddenTeam.text).not.toContain("Ekip B");

    const hiddenPhases = await request(app)
      .get(`/api/teams/${teamB.id}/phases`)
      .set("Cookie", cookieFor(userA.id))
      .expect(404);
    expect(hiddenPhases.body.code).toBe("NOT_FOUND");
    expect(hiddenPhases.text).not.toContain(phase.body.id);

    const visibleTeams = await request(app)
      .get("/api/teams")
      .set("Cookie", cookieFor(userA.id))
      .expect(200);
    expect(visibleTeams.body.map((team: { id: string }) => team.id)).toEqual([
      teamA.id,
    ]);
  });

  it("fazları numaraya göre listeler, yalnız lider oluşturur ve tekrar numarayı reddeder", async () => {
    const lead = await createUser("Faz lideri");
    const member = await createUser("Faz üyesi");
    const team = await createTeam(lead.id, "Faz ekibi");
    await db.orm.public.Membership.create({
      teamId: team.id,
      userId: member.id,
      role: "member",
    });

    await request(app)
      .get(`/api/teams/${team.id}/phases`)
      .set("Cookie", cookieFor(member.id))
      .expect(200)
      .expect([]);

    const phaseInput = {
      number: 2,
      name: "Geliştirme",
      startDate: "2026-09-01",
      endDate: "2027-01-31",
    };
    const forbidden = await request(app)
      .post(`/api/teams/${team.id}/phases`)
      .set("Cookie", cookieFor(member.id))
      .send(phaseInput)
      .expect(403);
    expect(forbidden.body.code).toBe("FORBIDDEN");

    const created = await request(app)
      .post(`/api/teams/${team.id}/phases`)
      .set("Cookie", cookieFor(lead.id))
      .send(phaseInput)
      .expect(201);
    expect(created.body).toMatchObject({
      teamId: team.id,
      ...phaseInput,
    });

    const duplicate = await request(app)
      .post(`/api/teams/${team.id}/phases`)
      .set("Cookie", cookieFor(lead.id))
      .send(phaseInput)
      .expect(409);
    expect(duplicate.body.code).toBe("PHASE_NUMBER_TAKEN");

    const invalidDates = await request(app)
      .post(`/api/teams/${team.id}/phases`)
      .set("Cookie", cookieFor(lead.id))
      .send({ ...phaseInput, number: 3, startDate: "2027-02-01" })
      .expect(422);
    expect(invalidDates.body.code).toBe("VALIDATION_ERROR");
  });

  it("değerlendiricileri ekip yeterliliğine katmaz", async () => {
    const lead = await createUser("Uyarı lideri");
    const member = await createUser("Uyarı üyesi");
    const evaluator = await createUser("Uyarı değerlendiricisi");
    const additionalMember = await createUser("Ek ekip üyesi");
    const team = await request(app)
      .post("/api/teams")
      .set("Cookie", cookieFor(lead.id))
      .send({
        name: "Uyarı ekibi",
        course: "Test dersi",
        term: "2026 Güz",
        minMembers: 3,
      })
      .expect(201);
    createdTeamIds.push(team.body.id);

    await db.orm.public.Membership.create({
      teamId: team.body.id,
      userId: member.id,
      role: "member",
    });
    await db.orm.public.Membership.create({
      teamId: team.body.id,
      userId: evaluator.id,
      role: "evaluator",
    });

    const incomplete = await request(app)
      .get(`/api/teams/${team.body.id}`)
      .set("Cookie", cookieFor(lead.id))
      .expect(200);
    expect(incomplete.body.warnings).toEqual(["TEAM_INCOMPLETE"]);

    await db.orm.public.Membership.create({
      teamId: team.body.id,
      userId: additionalMember.id,
      role: "member",
    });
    const complete = await request(app)
      .get(`/api/teams/${team.body.id}`)
      .set("Cookie", cookieFor(lead.id))
      .expect(200);
    expect(complete.body.warnings).toEqual([]);
  });

  it("veritabanında olmayan oturum sahibinin ekip oluşturmasını reddeder", async () => {
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", cookieFor(randomUUID()))
      .send({
        name: "Sahipsiz ekip",
        course: "Test dersi",
        term: "2026 Güz",
      })
      .expect(401);

    expect(response.body.code).toBe("UNAUTHENTICATED");
  });

  it("minMembers maxMembers'dan büyükse ekip oluşturmayı reddeder", async () => {
    const user = await createUser("Sınır denetim kullanıcısı");
    const response = await request(app)
      .post("/api/teams")
      .set("Cookie", cookieFor(user.id))
      .send({
        name: "Geçersiz ekip",
        course: "Test dersi",
        term: "2026 Güz",
        minMembers: 8,
        maxMembers: 5,
      })
      .expect(422);

    expect(response.body.code).toBe("VALIDATION_ERROR");
  });
});
