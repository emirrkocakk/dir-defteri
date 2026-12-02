export const REDACTED_PLACEHOLDER = "[GİZLENDİ]";

const SECRET_DETECTION_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{8,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
] as const;

const SECRET_REDACTION_PATTERNS = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  /\bsk-[A-Za-z0-9_-]{8,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,
] as const;

/** Metinde FR-16 kapsamındaki gizli anahtar kalıplarından biri geçiyor mu? */
export function containsSecret(value: string): boolean {
  return SECRET_DETECTION_PATTERNS.some((pattern) => pattern.test(value));
}

/**
 * Dışa aktarılan DIR beyanlarında (Markdown ve PDF) gizli anahtarların
 * açık metin olarak sızmasını engellemek için eşleşen kalıpları maskeler (FR-16, T7).
 */
export function redactSecrets(value: string): string {
  let result = value;
  for (const pattern of SECRET_REDACTION_PATTERNS) {
    result = result.replace(pattern, REDACTED_PLACEHOLDER);
  }
  return result;
}
