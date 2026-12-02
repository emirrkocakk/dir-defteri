/** UC-08 · FR-13: öğretim üyesi (evaluator) ekibi yalnız okur; ekip ve görev sayfalarının üstünde görünür. */
export function SaltOkunurNotu() {
  return (
    <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
      Bu ekipte öğretim üyesi olarak bulunuyorsun: görevleri, kayıtları ve puanları görebilirsin;
      değişiklik yapamaz ve kayıt onaylayamazsın.
    </p>
  )
}
