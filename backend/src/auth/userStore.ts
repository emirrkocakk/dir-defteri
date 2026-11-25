import crypto from "node:crypto";

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
}

const usersByEmail = new Map<string, UserRecord>();
const usersById = new Map<string, UserRecord>();

export const userStore = {
  findByEmail(email: string): UserRecord | undefined {
    return usersByEmail.get(email.toLowerCase());
  },
  findById(id: string): UserRecord | undefined {
    return usersById.get(id);
  },
  create(input: { email: string; name: string; passwordHash: string }): UserRecord {
    const record: UserRecord = {
      id: crypto.randomUUID(),
      email: input.email.toLowerCase(),
      name: input.name,
      passwordHash: input.passwordHash,
    };
    usersByEmail.set(record.email, record);
    usersById.set(record.id, record);
    return record;
  },
  clear(): void {
    usersByEmail.clear();
    usersById.clear();
  },
};