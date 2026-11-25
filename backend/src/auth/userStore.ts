import crypto from "crypto";

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: Date;
}

const usersByEmail = new Map<string, UserRecord>();
const usersById = new Map<string, UserRecord>();

export const userStore = {
  async findByEmail(email: string): Promise<UserRecord | null> {
    return usersByEmail.get(email.toLowerCase()) ?? null;
  },

  async findById(id: string): Promise<UserRecord | null> {
    return usersById.get(id) ?? null;
  },

  async create(data: { email: string; name: string; passwordHash: string }): Promise<UserRecord> {
    const record: UserRecord = {
      id: crypto.randomUUID(),
      email: data.email.toLowerCase(),
      name: data.name,
      passwordHash: data.passwordHash,
      createdAt: new Date(),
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