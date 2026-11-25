# Kod inceleme kaydı (F3-14)

Kalite kapısı K3 ve Definition of Done'ın "PR en az bir başka üye tarafından onaylandı" maddesinin
kanıtıdır. Kaydı tutan: Emir Bozpınar.

Kurallar:

- Her PR, [CONTRIBUTING.md](../CONTRIBUTING.md) "Kim onaylıyor?" tablosundaki inceleyicilere gider;
  kendi PR'ınızı onaylayamazsınız.
- İnceleyen, PR'a en az bir **somut** yorum yazar (okunabilirlik, hata yönetimi, yetki kontrolü, test;
  PR şablonundaki kontrol listesi). Yorumsuz "Approve" inceleme sayılmaz.
- Her bulgu ve onu kapatan düzeltme commit'i bu tabloya işlenir. Demoda en öğretici 3–4 bulgu
  anlatılır.

## İnceleme tablosu

Durum: 25 Kasım 2026, 19:05 itibarıyla GitHub'daki hâl.

| PR | Yazan | İnceleyen (CONTRIBUTING'e göre gereken) | Bulgu | Kontrol listesi maddesi | Düzeltme commit'i | Durum |
| --- | --- | --- | --- | --- | --- | --- |
| #1 docs: API kontratı düzeltmeleri (R-12–R-19) | @emirrkocakk | `openapi.yaml`: Abdurrahman **ve** Onur (K3); `docs/gereksinimler.md`, `docs/kalite-ve-test.md`: Emir Bozpınar; `docs/guvenlik.md`: Emir Alagöz | Yazılı inceleme olmadan birleştirildi; kontrat değişikliği frontend ve backend sorumlusunun onayını almadı | Gerekli inceleyiciler *Reviewers*'a eklendi | — | Birleşti (23 Kasım), inceleme yok |
| #2 docs: çalışma şekli, çalışma prensipleri ve README | @emirrkocakk | Ekipten herhangi biri ("Diğer her şey") | Yazılı inceleme olmadan birleştirildi | Gerekli inceleyiciler *Reviewers*'a eklendi | — | Birleşti (23 Kasım), inceleme yok |
| #20 feat: frontend iskeleti, giriş ve kayıt ekranları, API istemcisi (UC-01) | @Onurozcan57 | Emir Alagöz (kimlik doğrulama: giriş/kayıt ekranları, `AuthProvider`, `RouteGuards`) | Henüz inceleme yorumu yok | — | — | İnceleme bekliyor (24 Kasım'da Emir Alagöz'den istendi) |
| #21 docs: mimari kararlar (F3-02) | @agokcenn1 | Ekipten herhangi biri; ADR-003 (ekip izolasyonu) ve ADR-004 (oturum) kimlik doğrulama ve ekip izolasyonuyla ilgili olduğundan Emir Alagöz de | PR şablonu doldurulmamış: `Closes #` boş, Gereksinim boş, YZ kullanımı (DIR) boş, kontrol listesi işaretsiz; inceleyici eklenmemiş | `Closes #<issue>`; YZ kullanımı (DIR); Gerekli inceleyiciler *Reviewers*'a eklendi | — | İnceleme bekliyor |
| #22 docs: DIR V2 kararı (R-20, FR-08) | @emirbozpinar | `openapi.yaml`: Abdurrahman **ve** Onur (K3); `docs/gereksinimler.md`, `docs/kalite-ve-test.md`: Emir Bozpınar, yazar olduğu için yerine ekipten başka biri | — | — | — | İnceleme bekliyor (25 Kasım'da Emir Alagöz, Onur, Abdurrahman ve Emir Koçak'tan istendi) |

Yeni PR'lar tabloya açıldıkları gün eklenir. Bulgu birden fazlaysa her biri ayrı satıra yazılır.

## Kabul kriteri takibi

F3-14'ün "bitti" ölçütü ve bugünkü durum:

| Ölçüt | Hedef | Şu an |
| --- | --- | --- |
| Yazılı inceleme yorumu olan PR | ≥ 6 | 0 / 6 |
| Düzeltme commit'i bağlanmış bulgu | ≥ 3 | 0 / 3 |
| Demo için seçilmiş bulgu | 3–4 | Henüz seçilmedi |

Şimdiye kadarki bulguların hepsi süreçle ilgili (inceleme ve şablon); kod içeriğine dair yazılı bulgu
henüz yok. #20, #21 ve #22'nin incelemeleri yazıldıkça tablo güncellenir.

## Demo için seçilen bulgular

Seçilince doldurulacak (bulgu, PR, düzeltme commit'i, neden öğretici):

1. _…_
2. _…_
3. _…_
4. _…_

Adaylar:

- **#1 ve #2 incelemesiz birleşti.** Repo ücretsiz planda olduğu için dal koruması ve CODEOWNERS
  uygulanmıyor (CONTRIBUTING.md); kural yalnız ekip disipliniyle işliyor. Özellikle #1 bir API
  kontratı değişikliğiydi ve K3'ün iki onay şartı atlandı. Ders: süreç kuralı otomatik zorlanmayınca
  ilk baskıda atlanıyor; GitHub Pro'ya geçip dal korumasını açmak bir iyileştirme önerisi.
- **#21 şablonu doldurulmadan açıldı.** `Closes #` ve gereksinim kimliği olmayınca izlenebilirlik
  kopuyor, YZ kullanımı bölümü boş kalınca DIR beyanına girdi eksik kalıyor.
- İnceleme yorumları geldikçe kod içeriğine dair bulgular (ör. #20'de kimlik doğrulama, #22'de
  kontrat) bu listeye eklenir.
