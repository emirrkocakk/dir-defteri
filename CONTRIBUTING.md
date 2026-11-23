# Çalışma şekli

Repoda çalışmaya başlamadan önce bu dosyayı ve [Çalışma prensipleri](docs/calisma-prensipleri.md)'ni okuyun.

Git işleri için komut satırı gerekmez; dal, commit, push ve PR adımları **GitHub Desktop** ve
github.com üzerinden yapılır. Test ve lint komutları terminalde çalışır (komutlar iskelet kurulunca
[README](README.md)'ye eklenecek).

## İlk kurulum (bir kez)

1. GitHub'dan gelen davet e-postasını kabul edin.
2. [GitHub Desktop](https://desktop.github.com/)'u kurun, GitHub hesabınızla giriş yapın.
3. **E-posta ayarı:** *File → Options → Git* bölümünde e-posta olarak
   `...@users.noreply.github.com` ile biten adresi seçin. Kişisel Gmail adresiyle atılan commit'leri
   GitHub, e-posta gizliliği açıksa push sırasında reddeder.
4. *File → Clone repository* ile `emirrkocakk/dir-defteri`'yi klonlayın. Açılan dal `develop` olmalı.

## Dallar

Faz 1'deki GitHub Flow, sprint sonu sürümlerini ayırmak için `develop` dalı eklenerek genişletildi.

- **`main`**: Sprint sonunda teslim edilen, kararlı sürüm. Buraya doğrudan kimse yazmaz; yalnız
  `develop`'tan sürüm PR'ı ile birleşir.
- **`develop`**: Bitmiş işlerin toplandığı ana çalışma dalı (varsayılan dal). PR'lar buraya açılır.
- **İş dalları**: Her iş için `develop`'tan yeni bir dal açılır. Dal adı use case ya da gereksinim
  kimliğiyle başlar:

| İş türü | Dal adı | Örnek |
| --- | --- | --- |
| Yeni özellik | `feature/<UC-xx>-<kisa-ad>` | `feature/UC-03-kayit-formu` |
| Hata düzeltme | `fix/<ID>-<kisa-ad>` | `fix/FR-08-yuvarlama` |
| Doküman | `docs/<kisa-ad>` | `docs/adr-veri-modeli` |
| Test, CI, araç | `test/...`, `chore/...` | `chore/ci-kalite-kapisi` |

Kısa adda Türkçe karakter ve boşluk kullanmayın (`kayit-formu`, `kayıt formu` değil).

## Bir işin baştan sona yolculuğu

1. **İşi seçin.** *Issues* sekmesinden size atanan ya da kimsenin almadığı bir issue seçin, kendinizi
   *Assignees*'e ekleyin. Issue yoksa önce açın (aşağıda "Issue açarken").
2. **Dal açın.** GitHub Desktop'ta *Current branch* menüsünden `develop`'u seçin, *Fetch origin* ile
   güncelleyin, *New branch* ile iş dalınızı `develop`'tan açın.
3. **Önce kontrat, önce test.** İş API'ye dokunuyorsa önce `openapi.yaml`'ı güncelleyin. Yeni
   davranışın testini aynı dalda yazın; beklenen değeri gereksinimden elle hesaplayın.
4. **Çalışın, commit atın.** Sol altta özeti Conventional Commits biçiminde yazıp *Commit*'e basın
   (aşağıda "Commit mesajları"). Küçük ve sık commit'ler tercih edilir.
5. **Yerel kontrol.** Commit sırasında Husky; lint, biçim ve değişen dosyaların testlerini çalıştırır
   (kalite kapısı K1). Hata verirse commit oluşmaz: hatayı düzeltip tekrar deneyin.
6. **Gönderin.** *Push origin* (ilk seferde *Publish branch*).
7. **PR açın.** *Create Pull Request*. Hedef dal **`develop`** olmalı. Şablondaki bütün başlıkları
   doldurun, `Closes #<issue>` yazın.
8. **İnceleme isteyin.** PR sayfasında *Reviewers*'a bir ekip arkadaşınızı ekleyin (aşağıda "Kim
   onaylıyor?"). Düzeltme istenirse aynı dalda değişip tekrar push edin; PR kendiliğinden güncellenir.
9. **Birleştirme.** CI yeşil ve en az 1 onay varsa **Squash and merge**. Dal silinir, issue kapanır.
   Ardından GitHub Desktop'ta `develop`'a geçip *Fetch origin → Pull origin* yapın.

Birleşmiş bir dalı yeni iş için tekrar kullanmayın; her iş için `develop`'tan yeni dal açın.

## Commit mesajları

[Conventional Commits](https://www.conventionalcommits.org/tr/v1.0.0/) kullanılır. Squash
birleştirmede PR başlığı commit mesajı olur; bu yüzden **PR başlığı da aynı biçimde** yazılır.

| Önek | Ne zaman | Örnek |
| --- | --- | --- |
| `feat:` | Yeni davranış | `feat: YZ kaydı formu (UC-03)` |
| `fix:` | Hata düzeltme | `fix: DIR% yuvarlama hatası (FR-08)` |
| `test:` | Yalnız test | `test: veto sınır değerleri (TC-11)` |
| `docs:` | Doküman, kontrat | `docs: veri modeli ADR'si` |
| `chore:` | Araç, CI, bağımlılık | `chore: CI'a gitleaks ekle` |
| `refactor:` | Davranış değiştirmeyen düzenleme | `refactor: puan doğrulayıcıyı ayır` |

## Ekip ve roller

Roller Faz 1 (Bölüm 2) ve Faz 2 (Bölüm 8) dokümanlarından alınmıştır. Herkes kod yazar; rol, kimin
neyden sorumlu olduğunu belirler.

| Üye | GitHub | Rol | Sahibi olduğu use case |
| --- | --- | --- | --- |
| Emir Koçak | @emirrkocakk | Proje Yöneticisi / Scrum Master | UC-01 Ekip ve proje oluşturma |
| Emir Bozpınar | @emirbozpinar | Gereksinim & İş Analisti (+ geçici Test & Kalite) | UC-02 Görev tanımlama ve atama |
| Abdurrahman Gökçen | @agokcenn1 | Backend Geliştirici | UC-04 DIR puanlama ve veto |
| Onur Özcan | @Onurozcan57 | Frontend / UI Geliştirici | UC-03 YZ etkileşimini kaydetme |
| Emir Alagöz | @EMiRALAGOZ1 | DevOps & Güvenlik Sorumlusu (+ kalite kapıları) | UC-06 DIR beyanını dışa aktarma |

UC-05 (Akran onayı) 6. üyeye ayrılmıştı; 6. üye katılana kadar sahibi sprint planlamada belirlenir.
Test & Kalite rolü geçici olarak paylaşıldı (Faz 2, R-11): test planı Emir Bozpınar'da, kalite
kapıları Emir Alagöz'de.

Faz 3'te mimari ve backend'i Abdurrahman, frontend'i Onur yönetir; CI'ı Emir Alagöz, inceleme
kontrol listesini Emir Bozpınar destekler.

## Kim onaylıyor?

Her PR en az **1 onay** alır; kendi PR'ınızı onaylayamazsınız. Aşağıdaki durumlarda inceleyici
belirlidir; PR'ı açan bu kişileri *Reviewers*'a ekler:

| Değişiklik | İnceleyici | Dayanak |
| --- | --- | --- |
| `openapi.yaml` (API kontratı) | **Abdurrahman ve Onur'un ikisi de** (biri yazarsa diğeri + 1 kişi) | K3 |
| Kimlik doğrulama, ekip izolasyonu, dışa aktarma/PDF, CI, Docker, gizli bilgi (`guvenlik` etiketi) | Emir Alagöz | `docs/guvenlik.md` |
| DIR hesaplama modülü ve testleri | Abdurrahman + Emir Bozpınar | NFR-02, %100 dal kapsamı |
| `docs/gereksinimler.md`, `docs/kalite-ve-test.md` | Emir Bozpınar | İzlenebilirlik |
| `develop` → `main` sürüm PR'ı | Emir Koçak açar, ekipten 1 kişi onaylar | Sprint sonu |
| Diğer her şey | Ekipten herhangi biri | DoD |

İnceleyen kişi kontrol listesine bakar: okunabilirlik, hata yönetimi, yetki kontrolü, test var mı
(K3).

> Repo ücretsiz planda ve özel olduğu için GitHub onaysız birleştirmeyi, `main`/`develop`'a doğrudan
> pushu ve CODEOWNERS'ı **uygulamaz**. Kurala uymak ekibin sorumluluğundadır. GitHub Pro'ya
> (Student Developer Pack ile ücretsiz) geçilirse dal koruması ve `.github/CODEOWNERS` açılır.

## Sprint ve pano

Ekip 2 haftalık sprintlerle Scrum uygular; iş GitHub Projects'teki Kanban panosunda görünür tutulur.
Sprint sınırları faz teslim tarihlerine hizalanır.

- **Sprint planlama** (sprint başı, 45 dk): faz çıktıları issue'lara bölünür, sahipleri atanır.
- **Haftalık senkron** (Discord, 30 dk) + WhatsApp'ta kısa yazılı günlük durum.
- **Sprint gözden geçirme:** faz çıktısı derste sunulmadan önce ekip içinde prova edilir.
- **Retrospektif** (15 dk): ne iyi gitti, ne iyileşmeli; Faz 5 "öğrenilen dersler"e girdi olur.

Pano kolonları: **Backlog → Yapılacak → Devam ediyor → Gözden geçirmede → Tamam.**
"Devam ediyor"da kişi başı **en fazla 2 iş** olur.

### Definition of Done

Bir iş ancak şunların hepsi sağlanınca "Tamam"a geçer:

- [ ] PR en az bir başka üye tarafından onaylandı (yukarıdaki tabloya göre)
- [ ] CI yeşil: lint, birim/entegrasyon/kontrat testleri, kapsam eşikleri
- [ ] Yeni fonksiyonlarda siklomatik karmaşıklık ≤ 10
- [ ] Yeni davranışın testi aynı PR'da; beklenen değerler gereksinimden
- [ ] API değiştiyse önce `openapi.yaml` güncellendi
- [ ] PR açıklamasında ilgili UC/FR kimliği var
- [ ] Kullanılan YZ araçları DIR Defteri'ne kaydedildi (PR şablonundaki bölüm)

## Issue açarken

- *New issue* dediğinizde form açılır: **Görev / Özellik** ya da **Hata**.
- Başlık gereksinim kimliğiyle başlar: `[FR-05] YZ kaydı formu`, `[UC-04] Puanlama ekranı`,
  `[TC-16] IDOR testi`. Kimlikler [docs/gereksinimler.md](docs/gereksinimler.md) ve
  [docs/kalite-ve-test.md](docs/kalite-ve-test.md)'den alınır.
- **Kabul kriteri** ("bitti" sayılması için ne doğru olmalı) ve **tahmini süre** (saat) zorunludur.
  Bunlar olmayan issue sprint'e alınmaz (kalite kapısı K0).
- Etiket ekleyin: bir `tip:`, bir `alan:`, bir `oncelik:`. Başka bir işi bekliyorsanız `engelli`
  etiketini ekleyip neyi beklediğinizi yazın.

## Pull request kuralları

- Açıklamada `Closes #<issue>` ve ilgili UC/FR kimliği bulunur.
- **CI kırmızıysa birleştirme yok.** Sonuç PR sayfasının altındaki *Checks* bölümünde görünür.
  Kırmızı işe tıklayıp hatayı okuyun, aynı dalda düzeltip tekrar push edin.
- İş dalından `develop`'a: **Squash and merge**. `develop`'tan `main`'e (sürüm): **Create a merge
  commit**.
- YZ kullandıysanız PR şablonundaki **YZ kullanımı (DIR)** bölümünü doldurun.

## Sprint sonu ve sürüm

1. Sprint gözden geçirmede "Must" kabul testleri ve kalite kapısı K5 kontrol edilir.
2. `develop` → `main` PR'ı açılır, başlığı `release: Sprint N`. Ekipten 1 onayla
   **Create a merge commit** ile birleşir.
3. `main` üzerinde sürüm etiketi oluşturulur: `v0.N` (*Releases → Draft a new release*), sürüm
   notuna sprintte kapanan issue'lar yazılır.

Kalite kapılarının eşikleri 1. sprintte **uyarı**, 2. sprintten itibaren **engelleyici**dir.

## Etiketler

| Grup | Etiketler |
| --- | --- |
| Tip | `tip:ozellik`, `tip:hata`, `tip:test`, `tip:dokuman`, `tip:altyapi` |
| Alan | `alan:backend`, `alan:frontend`, `alan:api`, `alan:ci`, `alan:genel` |
| Öncelik (MoSCoW) | `oncelik:must`, `oncelik:should`, `oncelik:could` |
| Diğer | `guvenlik`, `engelli` |

## Yapılmaması gerekenler

- `main` ya da `develop`'a doğrudan commit atmayın; her zaman kendi dalınızda çalışın.
- Onay gelmeden kendi PR'ınızı birleştirmeyin.
- `.env`, şifre, API anahtarı ya da token commit'lemeyin. Örnek değerler `.env.example`'a yazılır.
- Gerçek kişisel veri (gerçek öğrenci adı, e-posta, numara) test verisine ya da ekran görüntüsüne
  koymayın; tohum verisi uydurmadır.
- Ham SQL yazmayın; yalnız Prisma sorguları.
- Testteki beklenen değeri kodun çıktısından kopyalamayın; gereksinimden elle hesaplayın.
