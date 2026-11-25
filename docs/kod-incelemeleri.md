# Kod inceleme kaydı (F3-14)

Kalite kapısı K3 ve Definition of Done'ın "PR en az bir başka üye tarafından onaylandı" maddesinin
kanıtıdır. Kaydı tutan: Emir Bozpınar.

Kurallar:

- Her PR, [CONTRIBUTING.md](../CONTRIBUTING.md) "Kim onaylıyor?" tablosundaki inceleyicilere gider;
  kendi PR'ınızı onaylayamazsınız.
- İnceleyen, PR'a en az bir **somut** yorum yazar (okunabilirlik, hata yönetimi, yetki kontrolü, test;
  PR şablonundaki kontrol listesi). Yorumsuz "Approve" inceleme sayılmaz.
- Her bulgu ve onu kapatan düzeltme commit'i bu tabloya işlenir. Düzeltme commit'i yoksa bu açıkça
  "yok" diye yazılır. Demoda en öğretici 3–4 bulgu anlatılır.

## Güncel durum (26 Kasım 2026, 00:10)

Bulgu türleri: **süreç**, **kontrat**, **güvenlik**, **koordinasyon**. Düzeltme durumu dallardaki
kod okunarak kontrol edildi. GitHub arayüzünde görünen ama koddan doğrulanamayan maddeler (PR'ın
hedef dalı, başlığı) "kontrol edilmedi" diye işaretlendi.

### PR'lar

| PR | Yazan | İnceleyen (CONTRIBUTING'e göre gereken) | Yazılı inceleme | Durum |
| --- | --- | --- | --- | --- |
| #1 docs: API kontratı düzeltmeleri (R-12–R-19) | @emirrkocakk | `openapi.yaml`: Abdurrahman **ve** Onur (K3); `docs/gereksinimler.md`, `docs/kalite-ve-test.md`: Emir Bozpınar; `docs/guvenlik.md`: Emir Alagöz | Yok | Birleşti (23 Kasım) |
| #2 docs: çalışma şekli, çalışma prensipleri ve README | @emirrkocakk | Ekipten herhangi biri ("Diğer her şey") | Yok | Birleşti (23 Kasım) |
| #20 feat: frontend iskeleti, giriş ve kayıt ekranları, API istemcisi (UC-01) | @Onurozcan57 | Emir Alagöz (kimlik doğrulama) | Var: @emirrkocakk, 25 Kasım | Açık |
| #21 docs: mimari kararlar (F3-02) | @agokcenn1 | Ekipten herhangi biri; ADR-003/004 kimlik doğrulama ve ekip izolasyonu olduğu için Emir Alagöz de | Var: @emirrkocakk onayladı, 25 Kasım | Birleşti (25 Kasım 20:57, `96ec168`) |
| #22 docs: DIR V2 kararı (R-20, FR-08) | @emirbozpinar | `openapi.yaml`: Abdurrahman **ve** Onur (K3); dokümanlar: Emir Bozpınar yazar olduğu için ekipten başka biri | Var: @emirrkocakk inceledi, @Onurozcan57 onayladı, 25 Kasım | Birleşti (25 Kasım 20:47, `b37a342`) |
| #23 docs: kod inceleme kaydı (F3-14) | @emirbozpinar | Ekipten herhangi biri, Emir Bozpınar dışında | Var: @agokcenn1 değişiklik istedi, 25 Kasım | Açık (bu güncelleme o isteğe yanıttır) |
| #24 Proje iskeleti (F3-03) | @EMiRALAGOZ1 | CI, Docker, gizli bilgi: Emir Alagöz yazar olduğu için ekipten başka biri | Var: @emirrkocakk, 25 Kasım | Açık |
| #25 CI kalite kapısı K2 (F3-04) | @EMiRALAGOZ1 | CI: Emir Alagöz yazar olduğu için ekipten başka biri | Var: @emirrkocakk, 25 Kasım | Açık |
| #26 Kayıt, giriş, oturum (F3-07) | @EMiRALAGOZ1 | Kimlik doğrulama: Emir Alagöz yazar olduğu için ekipten başka biri | Var: @emirrkocakk, 25 Kasım | Açık |

### Bulgular

| PR | Bulgu | Tür | Kontrol listesi maddesi | Düzeltme commit'i | Durum |
| --- | --- | --- | --- | --- | --- |
| #1 | Yazılı inceleme olmadan birleştirildi; kontrat değişikliği K3'ün istediği Abdurrahman + Onur onayını almadı | Süreç | Gerekli inceleyiciler *Reviewers*'a eklendi | Yok (birleşmiş PR) | Açık, ders olarak kayıtlı |
| #2 | Yazılı inceleme olmadan birleştirildi | Süreç | Gerekli inceleyiciler *Reviewers*'a eklendi | Yok (birleşmiş PR) | Açık, ders olarak kayıtlı |
| #20 | Olumlu: T2 sağlanıyor (JWT httpOnly çerezde, `localStorage` yok); tipler `openapi.yaml`'dan üretiliyor; `errors.ts`'deki `Record<ErrorCode, …>` kontrat kayarsa derlemeyi kırıyor; ESLint karmaşıklık ≤ 10 | — | Okunabilirlik, test | — | İyi örnek, bulgu değil |
| #20 | #22 birleşince `npm run api:types` yeniden çalıştırılmalı; `schema.d.ts`'de `band` ve `VETO_PRIVACY` yok | Kontrat | API değiştiyse önce `openapi.yaml` güncellendi | `e3e2ef4`, ama #20'nin dalında değil, `feature/UC-03-demo-ekranlari` dalında | Kısmen: #20'nin dalında tipler hâlâ eski |
| #20 | `frontend/` klasörü #24'teki ayrı `frontend/` ile çakışıyor | Koordinasyon | — | Yok | Açık (bkz. #24) |
| #21 | İçerik: dört ADR'de seçenekler, gerekçe ve karar var; R-20 ve `openapi.yaml` ile tutarlı | — | — | — | Onaylandı |
| #21 | Gerekli güvenlik inceleyicisi (Emir Alagöz) incelemeye katılmadı. ADR-003 ekip izolasyonu, ADR-004 oturum/kimlik doğrulama kararı içeriyor; birleşmeden önce yalnız @emirrkocakk inceledi | Süreç | Gerekli inceleyiciler *Reviewers*'a eklendi | Yok (birleşmiş PR) | Açık, ders olarak kayıtlı |
| #22 | Bulgu yok: TC-24 sınırları elle doğrulandı ((1,3,4)=9, (1,3,5)=12, (2,4,5)=32, (3,3,5)=36, (3,5,5)=60, (4,4,5)=64); TC-12'nin tam sayı beklentisi doğru; kontrat tutarlı | — | — | — | Onaylandı |
| #22 | K3, `openapi.yaml` için Abdurrahman **ve** Onur onayını istiyordu; birleşmeden önce yalnız Onur onayladı | Süreç | Gerekli inceleyiciler *Reviewers*'a eklendi | Yok (birleşmiş PR) | Açık, ders olarak kayıtlı |
| #24 | Kod push edilmemişti; dal `develop` ile aynıydı | Süreç | — | `807a677` (iskelet), `3581805` (`/health` giriş dosyası) | Düzeltildi |
| #24 | PR'ın hedef dalı `main`, `develop` olmalı (CONTRIBUTING → Dallar) | Süreç | Hedef dal `develop` | — | Kontrol edilmedi: dal içeriği `develop`'tan açılmış (ortak ata `d266013`), PR'ın hedef dalı koddan görülemiyor |
| #24 | `frontend/` #20'deki frontend'i tekrarlıyor | Koordinasyon | — | Yok | Açık: dalda hâlâ ayrı bir Vite şablonu `frontend/` var |
| #24 | Başlık Conventional Commits biçiminde değil; `Closes #5` yok | Süreç | PR başlığı Conventional Commits; `Closes #<issue>` | — | Kontrol edilmedi (PR başlığı ve açıklaması koddan görülemiyor) |
| #25 | Kod push edilmemişti; `ci.yml` olmadığı için hiçbir kontrol çalışmadı | Süreç | — | `6069583` (`.github/workflows/ci.yml`) | Düzeltildi |
| #25 | CI, #24'ün üzerine kurulmalı | Koordinasyon | — | `76b12f3` (#24'ün dalı birleştirildi) | Düzeltildi |
| #25 | Tetikleyici `develop`'a push'u ve `develop`'a açılan PR'ları da kapsamalı | Süreç | — | Yok | Açık: `ci.yml` yalnız `main`'e push ve `main`'e PR ile tetikleniyor |
| #26 | Kod push edilmemişti | Süreç | — | `952906d` | Düzeltildi |
| #26 | Çerez adı `dir_session`; kontrat ve ADR-004 `session` diyor | Kontrat | API değiştiyse önce `openapi.yaml` güncellendi | Yok | Açık: `authMiddleware.ts`'de `AUTH_COOKIE_NAME = "dir_session"` |
| #26 | Çerezde `Secure` bayrağı yok (T2) | Güvenlik | Güvenlik: kimlik doğrulama | Yok | Kısmen: `secure: process.env.NODE_ENV === "production"`; geliştirme ve testte `Secure` yok |
| #26 | Hız sınırı yalnız IP değil, e-posta + IP başına olmalı (T1) | Güvenlik | Güvenlik: kimlik doğrulama | Yok | Açık: `express-rate-limit` varsayılan anahtarla, yalnız IP başına sayıyor |
| #26 | Yanlış e-posta ve yanlış parola aynı yanıtı vermeli | Güvenlik | Güvenlik: kimlik doğrulama | `952906d` | Düzeltildi: ikisi de 401 "E-posta veya sifre hatali" |

Bu güncelleme yazılırken kodda görülen, PR'lara henüz yorum olarak yazılmamış noktalar (inceleyene
iletilecek):

- #26: Hata gövdesi `{ error: "..." }`; kontrat `{ code, message }` istiyor. Geçersiz istek 400
  dönüyor; R-19'a göre 422 `VALIDATION_ERROR` olmalı (kontrat).
- #26: `JWT_SECRET` tanımlı değilse koddaki sabit yedek anahtar kullanılıyor (güvenlik, T2).
- #26: Bilinmeyen e-postada bcrypt karşılaştırması yapılmadığı için yanıt süresinden hesabın var olup
  olmadığı anlaşılabilir (güvenlik; "aynı yanıt" kuralının devamı).
- #24: `backend/` altında YZ aracı dosyaları commit'lenmiş (`.claude/`, `.cursor/`, `.devin/`,
  `.agents/` altında `SKILL.md`); repoda kalıp kalmayacakları kararlaştırılmalı.

## Kabul kriteri takibi (26 Kasım 2026, 00:10)

| Ölçüt | Hedef | Durum |
| --- | --- | --- |
| Yazılı inceleme yorumu olan PR | ≥ 6 | **6 / 6**: #20, #21, #22, #24, #25, #26 (#23'teki inceleme sayılmadı; kaydın kendisi) |
| Düzeltme commit'i bağlanmış bulgu | ≥ 3 | **6**: #24 push (`807a677`, `3581805`); #25 `ci.yml` (`6069583`); #25 #24 üzerine (`76b12f3`); #26 push (`952906d`); #26 aynı yanıt (`952906d`); #20 tipler (`e3e2ef4`, başka dalda) |
| Demo için seçilmiş bulgu | 3–4 | **4** (aşağıda) |

Açık kalan önemli bulgular: #26 çerez adı, `Secure` ve hız sınırı anahtarı; #25 tetikleyicide
`develop`; #20 ↔ #24 çift `frontend/`. Ders olarak kayıtlı: #1, #21, #22 gerekli onaylar
alınmadan birleşti.

## Demo için seçilen bulgular

1. **#26 çerez adı ve `Secure` (kontrat, güvenlik).** Kod `dir_session` adlı ve geliştirmede
   `Secure` olmayan bir çerez kuruyor; kontrat ve ADR-004 `session`, T2 ise `Secure` istiyor.
   Kontratın tek doğruluk kaynağı olması bu kaymayı incelemede yakalattı. Henüz düzeltme commit'i
   yok; demoda açık bulgu olarak, nasıl düzeltileceğiyle birlikte anlatılır.
2. **#24–#26 kod push edilmeden PR açıldı, #24 `main`'e açıldı (süreç).** İnceleyici boş PR'ları
   işaretledi; kod 25 Kasım 23:44'te push edildi (`807a677`, `6069583`, `952906d`). Ders: PR, push
   edilmiş ve doğru dala açılmış kodla başlar.
3. **#20 ↔ #24 çift `frontend/` (koordinasyon).** İki PR aynı klasörü ayrı ayrı kuruyor; ADR-001
   bağımsız paketler diyor ama hangi frontend'in kalacağı konuşulmadı. Henüz düzeltme yok.
4. **K3'ün istediği onaylar alınmadan birleştirme: #1, #21, #22 (süreç).** #1 kontrat değişikliği
   hiç yazılı inceleme almadan, #22 yalnız Onur'un onayıyla (Abdurrahman'ınki olmadan), #21 ekip
   izolasyonu ve oturum ADR'leri güvenlik inceleyicisi Emir Alagöz olmadan birleşti. Repo ücretsiz
   planda olduğu için dal koruması ve CODEOWNERS uygulanmıyor; kural yalnız disipline kalıyor.
   İyileştirme önerisi: GitHub Pro ile dal korumasını ve CODEOWNERS'ı açmak.

## Önceki anlık görüntü (25 Kasım 2026, 19:05)

İlk sürümde yalnız #1, #2, #20, #21 ve #22 vardı. Hiçbir PR'da yazılı inceleme yoktu (0/6) ve
düzeltme commit'i bağlı bulgu yoktu (0/3). #21'in PR şablonu doldurulmamıştı (`Closes #`, Gereksinim
ve YZ kullanımı boş, inceleyici yok). #21 sonradan inceleme alıp birleştiği için bu bulgu güncel
tabloda yok; şablonun doldurulup doldurulmadığı kontrol edilmedi.
