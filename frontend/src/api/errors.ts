import type { ApiError, ErrorCode } from './client'

const MESAJLAR: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Girdiğiniz bilgilerde hata var. Lütfen işaretli alanları düzeltin.',
  UNAUTHENTICATED: 'Oturumunuz kapanmış. Lütfen tekrar giriş yapın.',
  FORBIDDEN: 'Bu işlem için yetkiniz yok.',
  NOT_FOUND: 'Aradığınız kayıt bulunamadı.',
  RATE_LIMITED: 'Çok fazla deneme yaptınız. Lütfen 15 dakika sonra tekrar deneyin.',
  EMAIL_TAKEN: 'Bu e-posta adresiyle zaten bir hesap var.',
  INVITE_EXPIRED: 'Davet bağlantısının süresi dolmuş.',
  TEAM_FULL: 'Ekip en çok üye sayısına ulaşmış.',
  ALREADY_MEMBER: 'Zaten bu ekibin üyesisiniz.',
  PHASE_NUMBER_TAKEN: 'Bu faz numarası ekipte zaten kullanılıyor.',
  TASK_HAS_RECORDS: 'YZ kaydı olan görev "YZ kullanılmadı" olarak işaretlenemez.',
  TASK_MARKED_NO_AI: 'Bu görev "YZ kullanılmadı" olarak işaretli; kayıt eklenemez.',
  SECRET_PATTERN_DETECTED: 'Metinde kişisel veri ya da gizli anahtar olabilecek bir ifade bulundu.',
  SELF_REVIEW_FORBIDDEN: 'Kendi kaydınızı onaylayamazsınız.',
  SCORE_REQUIRED: 'Onaya göndermeden önce kaydı puanlayın.',
  INVALID_STATUS: 'Kaydın şu anki durumunda bu işlem yapılamaz.',
  INTERNAL_ERROR: 'Beklenmeyen bir hata oluştu. Lütfen biraz sonra tekrar deneyin.',
}

const BAGLANTI_HATASI = 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.'

function apiHatasiMi(deger: unknown): deger is ApiError {
  return (
    typeof deger === 'object' &&
    deger !== null &&
    typeof (deger as ApiError).code === 'string' &&
    (deger as ApiError).code in MESAJLAR
  )
}

/**
 * API hatasını kullanıcıya gösterilecek Türkçe metne çevirir.
 * `ozel` ile ekrana özgü anlam verilebilir (ör. girişte 401 = yanlış e-posta/parola).
 */
export function hataMesaji(hata: unknown, ozel: Partial<Record<ErrorCode, string>> = {}): string {
  if (apiHatasiMi(hata)) return ozel[hata.code] ?? MESAJLAR[hata.code]
  return BAGLANTI_HATASI
}

// Sunucunun alan ayrıntısındaki `message`, doğrulama kütüphanesinin İngilizce metni olabilir
// (ör. 'must match format "email"'). Arayüz Türkçe olmalı (NFR-08); bu yüzden kullanıcıya
// hata koduna göre Türkçe bir alan mesajı gösterilir, sunucu metni gösterilmez.
const ALAN_MESAJI: Partial<Record<ErrorCode, string>> = {
  VALIDATION_ERROR: 'Bu alan geçersiz; lütfen kontrol edin.',
  SECRET_PATTERN_DETECTED: 'Gizli anahtar olabilecek bir değer var.',
}

/** Alan bazındaki sunucu hatalarını alan adına göre Türkçe mesajla gruplar (ör. { email: '...' }). */
export function alanHatalari(hata: unknown): Record<string, string> {
  if (!apiHatasiMi(hata) || !hata.details) return {}
  const mesaj = ALAN_MESAJI[hata.code] ?? MESAJLAR[hata.code]
  return Object.fromEntries(hata.details.map((d) => [d.field, mesaj]))
}
