import type { AiRecordInput } from '../api/client'
import type { Hatalar } from './auth'

// Kurallar openapi.yaml → AiRecordInput: araç, amaç, istem ve çıktı özeti zorunlu (en az 1 karakter);
// "Diğer" araçta araç adı zorunlu (en çok 100); metin alanları en çok 10.000 karakter (FR-16).
// Müdahale ve doğrulama boş olabilir; müdahale boşsa sunucu "pasif devretme" uyarısı döner.
const ZORUNLU: ReadonlyArray<[keyof AiRecordInput, string]> = [
  ['purpose', 'Amacı yazın.'],
  ['prompt', "YZ'ye ne istediğinizi yazın."],
  ['outputSummary', "YZ'nin ne ürettiğini kısaca yazın."],
]

const UZUN_OLABILIR: ReadonlyArray<keyof AiRecordInput> = [
  'purpose',
  'prompt',
  'outputSummary',
  'humanIntervention',
  'verificationEvidence',
]

export function kayitFormuDogrula(f: AiRecordInput): Hatalar<AiRecordInput> {
  const h: Hatalar<AiRecordInput> = {}
  for (const [alan, mesaj] of ZORUNLU) {
    if (!String(f[alan] ?? '').trim()) h[alan] = mesaj
  }
  for (const alan of UZUN_OLABILIR) {
    if (String(f[alan] ?? '').length > 10000) h[alan] = 'En fazla 10.000 karakter olabilir.'
  }
  if (f.tool === 'other' && !f.toolOther?.trim()) h.toolOther = 'Aracın adını yazın.'
  return h
}

/** Müdahale alanı boşsa kayıt pasif devretme sayılır (UC-03); kullanıcıya önce sorulur (Karar 4B). */
export function pasifDevretmeMi(f: AiRecordInput): boolean {
  return !f.humanIntervention?.trim()
}
