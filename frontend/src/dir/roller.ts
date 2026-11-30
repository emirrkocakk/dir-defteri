import type { TeamSummary } from '../api/client'

/** Ekip rollerinin arayüz adları (openapi.yaml → Role); ana sayfa ve ekip sayfasında ortak. */
export const ROL: Record<TeamSummary['myRole'], string> = {
  lead: 'Lider',
  member: 'Üye',
  evaluator: 'Değerlendirici',
}
