/** UC-08 · FR-13: değerlendirici ekibi yalnız okur; ekip ve görev sayfalarının üstünde görünür. */
export function SaltOkunurNotu() {
  return (
    <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
      Bu ekipte değerlendiricisin: görevleri, kayıtları ve puanları okuyabilirsin; değişiklik
      yapamaz ve kayıt onaylayamazsın.
    </p>
  )
}
