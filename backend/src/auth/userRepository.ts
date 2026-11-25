import type { Db } from "../../prisma/db.js";
import { isUniqueViolation } from "../db/postgresErrors.js";

/** Veritabanındaki kullanıcı; parola özeti yalnız bu katmanda ve auth servisinde dolaşır. */
export interface UserRecord {
  id: string;
  name: string;
  email: string;
  studentNo: string | null;
  passwordHash: string;
}

export interface NewUser {
  name: string;
  email: string;
  studentNo?: string;
  passwordHash: string;
}

/** Aynı e-posta ile ikinci kayıt (veritabanındaki benzersizlik kısıtı). */
export class EmailTakenError extends Error {
  constructor() {
    super("E-posta zaten kayıtlı");
    this.name = "EmailTakenError";
  }
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  /** E-posta kullanımdaysa EmailTakenError fırlatır. */
  create(user: NewUser): Promise<UserRecord>;
}

const USER_FIELDS = [
  "id",
  "name",
  "email",
  "studentNo",
  "passwordHash",
] as const;

/** Prisma 8 ORM ile kullanıcı deposu. Kullanıcılar ekip kapsamı dışındadır (ADR-003). */
export function createPrismaUserRepository(db: Db): UserRepository {
  const users = () => db.orm.public.User.select(...USER_FIELDS);

  return {
    async findByEmail(email) {
      return await users()
        .where((u) => u.email.eq(email))
        .first();
    },
    async findById(id) {
      return await users()
        .where((u) => u.id.eq(id))
        .first();
    },
    async create(user) {
      try {
        return await users().create(user);
      } catch (error) {
        if (isUniqueViolation(error)) throw new EmailTakenError();
        throw error;
      }
    },
  };
}
