import type { AiRecord } from '../api/client'

type Bant = NonNullable<AiRecord['score']>['band']

// Bant adları openapi.yaml → Score.band açıklamasından (R-20). Karar 1B (Onur Özcan): şimdilik
// kontrattaki adlar kullanılıyor; rehberdeki adlara geçilirse yalnız burası değişir.
export const BANTLAR: Record<Bant, { ad: string; kutu: string }> = {
  '0-10': { ad: 'Bant 1 · Pasif devretme', kutu: 'border-red-200 bg-red-50 text-red-800' },
  '11-35': { ad: 'Bant 2 · Sınırlı katılım', kutu: 'border-amber-200 bg-amber-50 text-amber-800' },
  '36-60': { ad: 'Bant 3 · Etkin ve dengeli', kutu: 'border-sky-200 bg-sky-50 text-sky-800' },
  '61-100': {
    ad: 'Bant 4 · Üst düzey sorumluluk',
    kutu: 'border-green-200 bg-green-50 text-green-800',
  },
}

export const VETO_MESAJI: Record<'VETO_LOW_REVIEW' | 'VETO_PRIVACY', string> = {
  VETO_LOW_REVIEW: 'Veto: yüksek riskli görevde gözden geçirme (R) en az 4 olmalı. Skor 0 sayıldı.',
  VETO_PRIVACY:
    'Veto: kayıtta kişisel veri ya da gizli anahtar olabileceği onaylandı. D = 1 sayıldı, skor 0.',
}
