// D, I, R boyutlarının 1–5 seviyelerinin kısa açıklamaları (UC-04: "1–5 ölçeği ve seviye
// açıklamaları gösterilir"). Ders materyalindeki DIR V2 rehberinin ölçeklerinden kısaltılarak
// özetlenmiştir; puanın kendisi sunucuda hesaplanır, burada yalnız kullanıcıya yol gösterilir.

export type Boyut = 'd' | 'i' | 'r'

export interface BoyutBilgisi {
  anahtar: Boyut
  ad: string
  soru: string
  seviyeler: readonly [string, string, string, string, string]
}

export const BOYUTLAR: readonly BoyutBilgisi[] = [
  {
    anahtar: 'd',
    ad: 'D · Keşif',
    soru: "YZ'ye amacı, bağlamı ve kısıtları ne kadar iyi verdin?",
    seviyeler: [
      'Bağlam vermeden ham istem',
      'Genel konu var, rol ve kısıtlar eksik',
      'Rol ve temel hedef belli, uygun araç seçildi',
      'Ayrıntılı bağlam, yapılmaması gerekenler ve kalite ölçütleri net',
      "Stratejik ve eksiksiz; YZ'ye bırakılmayacak sorumluluk sınırları açık",
    ],
  },
  {
    anahtar: 'i',
    ad: 'I · Etkileşim',
    soru: 'Çıktıyı ne kadar sorguladın, yönlendirdin, düzelttin?',
    seviyeler: [
      'İlk çıktı olduğu gibi alındı',
      'Yalnız küçük, görünüşle ilgili düzeltmeler',
      'Bir tur anlamlı geri bildirim, belirgin hatalar düzeltildi',
      'Birkaç tur eleştirel diyalog; hatalar ve gereksiz kısımlar ayıklandı',
      'Sürekli yönlendirme; farklı istem ya da araçlarla alternatifler karşılaştırıldı',
    ],
  },
  {
    anahtar: 'r',
    ad: 'R · Gözden geçirme',
    soru: 'Çıktıyı kendin, bağımsız olarak ne kadar doğruladın?',
    seviyeler: [
      'Hiç kontrol edilmeden kopyalandı',
      "Göz gezdirildi, YZ'nin doğru demesine güvenildi",
      'Bazı yerler kontrol edildi, derin test eksik',
      'Bağımsız doğrulama: kaynaklar kontrol edildi, kod çalıştırılıp test edildi',
      'Kapsamlı doğrulama; çıktı sözlü olarak savunulabilir',
    ],
  },
]
