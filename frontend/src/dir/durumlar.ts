import type { AiRecord } from '../api/client'

// Kayıt durumlarının arayüz karşılıkları openapi.yaml'ın açıklamasından alındı.
export const DURUMLAR: Record<AiRecord['status'], { ad: string; rozet: string }> = {
  draft: { ad: 'Taslak', rozet: 'bg-slate-100 text-slate-700' },
  pending_review: { ad: 'Onay bekliyor', rozet: 'bg-amber-100 text-amber-800' },
  approved: { ad: 'Onaylı', rozet: 'bg-green-100 text-green-800' },
  changes_requested: { ad: 'Düzeltme bekliyor', rozet: 'bg-red-100 text-red-800' },
}

/** Kayıt sahibinin onaya gönderebileceği durumlar (submitRecord). */
export function gonderilebilirMi(kayit: AiRecord): boolean {
  return !!kayit.score && (kayit.status === 'draft' || kayit.status === 'changes_requested')
}
