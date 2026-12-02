/** Uygulamanın ortam değişkenlerinden okunan ayarları. */
export interface AppConfig {
  /** JWT imza anahtarı; en az 32 karakter (T2, ADR-004). */
  jwtSecret: string;
  /** Oturum çerezine Secure bayrağı eklenir mi? Üretimde her zaman evet (ADR-004). */
  secureCookies: boolean;
  /** Ters vekil arkasında istemci IP'sini doğru okumak için Express `trust proxy` değeri. */
  trustProxy: number | false;
  /**
   * Derlenmiş frontend dosyalarının klasörü (Docker imajında). Verilirse backend arayüzü de sunar,
   * böylece arayüz ve API aynı kökenden gelir (NFR-06, devreye alma).
   */
  staticDir?: string;
}

const MIN_SECRET_LENGTH = 32;
const EXAMPLE_SECRET = "degistir-en-az-32-karakterlik-guclu-anahtar";

/**
 * Ayarları okur ve doğrular. Eksik ya da zayıf anahtarla sunucu hiç başlamaz;
 * koda gömülü yedek anahtar yoktur.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const production = env.NODE_ENV === "production";
  const jwtSecret = env.JWT_SECRET ?? "";

  if (jwtSecret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET en az ${MIN_SECRET_LENGTH} karakter olmalı (.env.example).`
    );
  }
  if (production && jwtSecret === EXAMPLE_SECRET) {
    throw new Error(
      "Üretimde .env.example'daki örnek JWT_SECRET kullanılamaz."
    );
  }

  return {
    jwtSecret,
    secureCookies: production,
    trustProxy: env.TRUST_PROXY ? Number(env.TRUST_PROXY) : false,
    ...(env.STATIC_DIR ? { staticDir: env.STATIC_DIR } : {}),
  };
}
