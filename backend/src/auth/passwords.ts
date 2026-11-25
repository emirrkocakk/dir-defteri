import bcrypt from "bcryptjs";

/** bcrypt maliyeti (T1, ADR-004). Ayarlanabilir değildir; testler de aynı maliyeti kullanır. */
export const BCRYPT_COST = 12;

/**
 * Var olmayan e-postayla girişte de aynı sürede yanıt vermek için karşılaştırılan özet.
 * Hiçbir parolaya karşılık gelmez (rastgele bir değerin özetidir).
 */
const DUMMY_HASH =
  "$2b$12$k5VPEyyb3ugfJaMm.INm..6PZmn.1Lh4GlPtdstn7B734.1f6Gh6K";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/** Özet yoksa (kullanıcı bulunamadı) sahte özetle karşılaştırır ve her zaman false döner. */
export async function verifyPassword(
  password: string,
  hash: string | undefined
): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return hash !== undefined && matches;
}
