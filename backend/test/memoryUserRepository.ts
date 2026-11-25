import { randomUUID } from "node:crypto";
import {
  EmailTakenError,
  type NewUser,
  type UserRecord,
  type UserRepository,
} from "../src/auth/userRepository.js";

/**
 * Testler için bellek içi kullanıcı deposu. Prisma deposuyla aynı arayüzü uygular;
 * Prisma deposunun kendisi userRepository.db.test.ts'de gerçek test DB'sine karşı sınanır.
 */
export function createMemoryUserRepository(): UserRepository & {
  all(): UserRecord[];
} {
  const byId = new Map<string, UserRecord>();

  return {
    async findByEmail(email) {
      return [...byId.values()].find((u) => u.email === email) ?? null;
    },
    async findById(id) {
      return byId.get(id) ?? null;
    },
    async create(user: NewUser) {
      if ([...byId.values()].some((u) => u.email === user.email))
        throw new EmailTakenError();
      const record: UserRecord = { id: randomUUID(), studentNo: null, ...user };
      byId.set(record.id, record);
      return record;
    },
    all: () => [...byId.values()],
  };
}
