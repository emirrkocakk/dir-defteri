import type { AiRecord, ScoreInput } from '../api/client'

type Score = NonNullable<AiRecord['score']>

// YALNIZ SAHTE SUNUCU İÇİN. Gerçek hesap backend'in DIR modülünde (F3-06); arayüz puanı ve bandı
// hiçbir zaman kendisi hesaplamaz, sunucudan gelen sonucu gösterir. Kural openapi.yaml ve R-20:
// dirPercent = Math.floor((d*i*r*8)/10); yüksek riskli görevde R < 4 → veto; gizlilik uyarısı
// onaylanarak kaydedilmiş kayıtta D = 1 → veto. Veto edilen kaydın puanı 0, bandı 0-10.

export function bant(puan: number): Score['band'] {
  if (puan <= 10) return '0-10'
  if (puan <= 35) return '11-35'
  if (puan <= 60) return '36-60'
  return '61-100'
}

export function puanHesapla(
  girdi: ScoreInput,
  durum: { yuksekRisk: boolean; gizlilikUyarisiOnaylandi: boolean },
): { score: Score; uyari?: 'VETO_LOW_REVIEW' | 'VETO_PRIVACY' } {
  const d = durum.gizlilikUyarisiOnaylandi ? 1 : girdi.d
  const uyari = durum.gizlilikUyarisiOnaylandi
    ? 'VETO_PRIVACY'
    : durum.yuksekRisk && girdi.r < 4
      ? 'VETO_LOW_REVIEW'
      : undefined
  const dirPercent = uyari ? 0 : Math.floor((d * girdi.i * girdi.r * 8) / 10)
  return {
    score: { ...girdi, d, dirPercent, band: bant(dirPercent), vetoed: !!uyari },
    uyari,
  }
}
