import dotenv from "dotenv";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./schema.d.js";
import contractJson from "./schema.json";

dotenv.config({ path: "../.env", quiet: true });

export const contract = contractFromJson<Contract>(contractJson);

/** Verilen bağlantı adresine bağlanan bir istemci üretir (testler ayrı test DB'si kullanır). */
export function createDb(url: string) {
  return postgres({ contract, url });
}

export type Db = ReturnType<typeof createDb>;

export const db = createDb(process.env["DATABASE_URL"]!);
