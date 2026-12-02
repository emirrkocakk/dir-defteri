import type { Db } from "../../prisma/db.js";
import { isUniqueViolation } from "../db/postgresErrors.js";
import { HttpError } from "../http/errors.js";

export type TeamRole = "lead" | "member" | "evaluator";

export interface CreateTeamInput {
  name: string;
  course: string;
  term: string;
  minMembers?: number;
  maxMembers?: number;
}

export interface CreatePhaseInput {
  number: number;
  name: string;
  startDate: string;
  endDate: string;
}

export interface TeamSummary {
  id: string;
  name: string;
  course: string;
  term: string;
  myRole: TeamRole;
}

export interface TeamMember {
  userId: string;
  name: string;
  role: TeamRole;
}

export interface TeamDetails {
  id: string;
  name: string;
  course: string;
  term: string;
  minMembers: number;
  maxMembers: number;
  members: TeamMember[];
  warnings: ("TEAM_INCOMPLETE")[];
}

export interface PhaseDetails {
  id: string;
  teamId: string;
  number: number;
  name: string;
  startDate: string;
  endDate: string;
}

export interface TeamService {
  listTeams(userId: string): Promise<TeamSummary[]>;
  createTeam(userId: string, input: CreateTeamInput): Promise<TeamDetails>;
  getTeam(userId: string, teamId: string): Promise<TeamDetails | null>;
  listPhases(userId: string, teamId: string): Promise<PhaseDetails[] | null>;
  createPhase(
    userId: string,
    teamId: string,
    input: CreatePhaseInput
  ): Promise<PhaseDetails>;
}

function dateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string") return value.slice(0, 10);
  throw new Error("Veritabanından geçersiz faz tarihi döndü.");
}

function teamWarnings(
  minMembers: number,
  members: TeamMember[]
): TeamDetails["warnings"] {
  const eligibleCount = members.filter(
    (member) => member.role !== "evaluator"
  ).length;
  return eligibleCount < minMembers ? ["TEAM_INCOMPLETE"] : [];
}

export function createPrismaTeamService(db: Db): TeamService {
  async function readTeam(teamId: string): Promise<TeamDetails | null> {
    const team = await db.orm.public.Team.select(
      "id",
      "name",
      "course",
      "term",
      "minMembers",
      "maxMembers"
    )
      .where({ id: teamId })
      .first();
    if (!team) return null;

    const memberships = await db.orm.public.Membership.select(
      "userId",
      "role"
    )
      .where({ teamId })
      .all();
    const members = await Promise.all(
      memberships.map(async (membership) => {
        const user = await db.orm.public.User.select("id", "name")
          .where({ id: membership.userId })
          .first();
        if (!user) throw new Error("Ekip üyeliğinin kullanıcısı bulunamadı.");
        return {
          userId: user.id,
          name: user.name,
          role: membership.role,
        };
      })
    );

    return {
      ...team,
      members,
      warnings: teamWarnings(team.minMembers, members),
    };
  }

  return {
    async listTeams(userId) {
      const memberships = await db.orm.public.Membership.select(
        "teamId",
        "role"
      )
        .where({ userId })
        .all();

      const teams = await Promise.all(
        memberships.map(async (membership) => {
          const team = await db.orm.public.Team.select(
            "id",
            "name",
            "course",
            "term"
          )
            .where({ id: membership.teamId })
            .first();
          if (!team) throw new Error("Ekip üyeliğinin ekibi bulunamadı.");
          return { ...team, myRole: membership.role };
        })
      );
      return teams.sort((left, right) => left.name.localeCompare(right.name));
    },

    async createTeam(userId, input) {
      const minMembers = input.minMembers ?? 5;
      const maxMembers = input.maxMembers ?? 7;
      if (minMembers > maxMembers)
        throw new HttpError(
          422,
          "VALIDATION_ERROR",
          "En az üye sayısı en çok üye sayısından büyük olamaz."
        );

      const teamId = await db.transaction(async (tx) => {
        const user = await tx.orm.public.User.select("id")
          .where({ id: userId })
          .first();
        if (!user)
          throw new HttpError(
            401,
            "UNAUTHENTICATED",
            "Oturum yok veya süresi dolmuş."
          );

        const team = await tx.orm.public.Team.create({
          name: input.name,
          course: input.course,
          term: input.term,
          minMembers,
          maxMembers,
        });
        await tx.orm.public.Membership.create({
          teamId: team.id,
          userId,
          role: "lead",
        });
        return team.id;
      });

      const created = await readTeam(teamId);
      if (!created) throw new Error("Oluşturulan ekip bulunamadı.");
      return created;
    },

    async getTeam(userId, teamId) {
      const membership = await db.orm.public.Membership.select("teamId")
        .where({ teamId, userId })
        .first();
      if (!membership) return null;
      return readTeam(teamId);
    },

    async listPhases(userId, teamId) {
      const membership = await db.orm.public.Membership.select("teamId")
        .where({ teamId, userId })
        .first();
      if (!membership) return null;

      const phases = await db.orm.public.Phase.select(
        "id",
        "teamId",
        "number",
        "name",
        "startDate",
        "endDate"
      )
        .where({ teamId })
        .all();

      return phases
        .sort((left, right) => left.number - right.number)
        .map((phase) => ({
          ...phase,
          startDate: dateOnly(phase.startDate),
          endDate: dateOnly(phase.endDate),
        }));
    },

    async createPhase(userId, teamId, input) {
      const membership = await db.orm.public.Membership.select("role")
        .where({ teamId, userId })
        .first();
      if (!membership)
        throw new HttpError(404, "NOT_FOUND", "Kaynak bulunamadı.");
      if (membership.role !== "lead")
        throw new HttpError(
          403,
          "FORBIDDEN",
          "Bu işlem için ekip lideri olmalısınız."
        );
      if (input.startDate > input.endDate)
        throw new HttpError(
          422,
          "VALIDATION_ERROR",
          "Faz başlangıç tarihi bitiş tarihinden sonra olamaz."
        );

      try {
        const phase = await db.orm.public.Phase.create({ teamId, ...input });
        return {
          ...phase,
          startDate: dateOnly(phase.startDate),
          endDate: dateOnly(phase.endDate),
        };
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        throw new HttpError(
          409,
          "PHASE_NUMBER_TAKEN",
          "Bu ekipte aynı numaralı faz zaten var."
        );
      }
    },
  };
}
