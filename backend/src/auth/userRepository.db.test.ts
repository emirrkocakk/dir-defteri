import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createDb } from "../../prisma/db.js";
import {
  createPrismaUserRepository,
  EmailTakenError,
} from "./userRepository.js";

// Gerçek PostgreSQL'e karşı çalışır; TEST_DATABASE_URL yoksa atlanır (CI'da henüz test DB yok).
// Yerelde: docker compose up -d test-db, migrasyonu test DB'ye uygula, sonra npm test.
const url = process.env.TEST_DATABASE_URL;

describe.runIf(url)("Prisma kullanıcı deposu (test DB)", () => {
  // Atlanan describe gövdesi de değerlendirilir; istemci bağlantıyı ilk sorguda açtığı için
  // adres yokken yer tutucu adresle kurulur ve hiç bağlanmaz.
  const db = createDb(url ?? "postgresql://atlandi");
  const users = createPrismaUserRepository(db);
  const email = `db-test-${randomUUID()}@ornek.edu.tr`;

  afterAll(async () => {
    await db.orm.public.User.where((u) => u.email.eq(email)).delete();
    await db.close();
  });

  it("kullanıcı oluşturur, e-posta ve kimlikle bulur", async () => {
    const created = await users.create({
      name: "DB Test",
      email,
      passwordHash: "$2b$12$x",
    });

    expect(created).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: "DB Test",
      email,
      studentNo: null,
      passwordHash: "$2b$12$x",
    });
    expect(await users.findByEmail(email)).toEqual(created);
    expect(await users.findById(created.id)).toEqual(created);
    expect(await users.findByEmail(`yok-${email}`)).toBeNull();
  });

  it("aynı e-posta ikinci kez eklenince EmailTakenError", async () => {
    await expect(
      users.create({ name: "Kopya", email, passwordHash: "$2b$12$y" })
    ).rejects.toBeInstanceOf(EmailTakenError);
  });
});
