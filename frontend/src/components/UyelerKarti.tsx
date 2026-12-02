import { useCallback, useRef, useState } from 'react'
import type { Team } from '../api/client'
import { ROL } from '../dir/roller'
import { DavetPenceresi } from './DavetKutusu'

// UC-01 · FR-02: ekip sayfasında üyeler kartı (Onur Özcan'ın isteği). Başlık satırında lider için
// "+ Üye ekle"; tıklanınca davet penceresi açılır. Altında üyeler tablosu.

type Uye = Team['members'][number]

/** Lider önce, sonra üyeler, en sonda öğretim üyesi; aynı rolde ada göre. */
const ROL_SIRASI: Record<Uye['role'], number> = { lead: 0, member: 1, evaluator: 2 }

const ROL_ROZETI: Record<Uye['role'], string> = {
  lead: 'bg-marka-50 text-marka-800',
  member: 'bg-slate-100 text-slate-700',
  evaluator: 'bg-sky-50 text-sky-800',
}

function UyeTablosu({ uyeler, benimId }: { uyeler: Uye[]; benimId?: string }) {
  const sirali = [...uyeler].sort(
    (a, b) => ROL_SIRASI[a.role] - ROL_SIRASI[b.role] || a.name.localeCompare(b.name, 'tr'),
  )
  return (
    <table aria-label="Ekip üyeleri" className="w-full text-left text-sm">
      <thead className="text-xs uppercase tracking-wide text-slate-500">
        <tr>
          <th scope="col" className="px-4 py-2 font-medium sm:px-5">
            Ad
          </th>
          <th scope="col" className="px-4 py-2 text-right font-medium sm:px-5">
            Rol
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200">
        {sirali.map((u) => (
          <tr key={u.userId}>
            <th scope="row" className="px-4 py-3 font-medium text-slate-900 sm:px-5">
              {u.name}
              {u.userId === benimId && <span className="font-normal text-slate-500"> (sen)</span>}
            </th>
            <td className="px-4 py-3 text-right sm:px-5">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ROL_ROZETI[u.role]}`}
              >
                {ROL[u.role]}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function UyelerKarti({ ekip, benimId }: { ekip: Team; benimId?: string }) {
  const [davetAcik, setDavetAcik] = useState(false)
  const ekleDugmesi = useRef<HTMLButtonElement>(null)
  const lider = ekip.members.some((m) => m.userId === benimId && m.role === 'lead')

  // Pencere kapanınca odak "Üye ekle" düğmesine döner (klavyeyle kullananlar için).
  const kapat = useCallback(() => {
    setDavetAcik(false)
    ekleDugmesi.current?.focus()
  }, [])

  return (
    <section
      aria-labelledby="uyeler-baslik"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
        <h2 id="uyeler-baslik" className="text-lg font-semibold text-slate-900">
          Üyeler <span className="text-sm font-normal text-slate-500">({ekip.members.length})</span>
        </h2>
        {lider && (
          <button
            ref={ekleDugmesi}
            type="button"
            aria-haspopup="dialog"
            onClick={() => setDavetAcik(true)}
            className="inline-flex items-center rounded-lg bg-marka-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-marka-700"
          >
            + Üye ekle
          </button>
        )}
      </div>
      <UyeTablosu uyeler={ekip.members} benimId={benimId} />
      {davetAcik && <DavetPenceresi ekipId={ekip.id} onKapat={kapat} />}
    </section>
  )
}
