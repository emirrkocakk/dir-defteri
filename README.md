# DIR Defteri

Öğrenci ekiplerinin her yapay zeka (YZ) kullanımını **DIR çerçevesine** (Keşfet–Etkileşim–İnceleme)
göre kaydettiği, puanladığı, akran onayından geçirdiği ve rapora hazır **DIR beyanı** olarak dışa
aktardığı web uygulaması.

Yazılım Kalite Standartları dersi grup projesi.

## Neyi çözüyor?

Ekipler YZ'yi yoğun kullanıyor, ama hangi aracın ne için kullanıldığı, insanın nereye müdahale ettiği
ve sonucun nasıl doğrulandığı kaydedilmiyor. Beyanlar dönem sonunda hafızadan yazılıyor; eksik ve
tutarsız kalıyor. DIR Defteri her kullanımı anında kaydettirir, puanlatır, ekipten bir başkasına
onaylatır ve beyanı otomatik üretir.

**DIR puanı (DIR V2, R-20):** Her kayıt D, I, R için 1–5 arası puanlanır;
`DIR% = Floor(0,8 × D × I × R)`, aşağı yuvarlanmış tam sayı. Puan 4 bantla gösterilir: 0–10 Pasif
devretme, 11–35 Sınırlı katılım, 36–60 Etkin ve dengeli, 61–100 Üst düzey sorumluluk.
Veto (puan 0): yüksek riskli görevde R < 4 ya da gizli anahtar / kişisel veri uyarısı onaylanarak
kaydedilen kayıt (gizlilik vetosu, D = 1). "YZ kullanılmadı" görevlerde sonuç "uygulanmaz"dır.

| Senaryo | D, I, R | DIR% | Bant |
| --- | --- | --- | --- |
| A | 1, 1, 1 | 0 | 0–10 |
| B, C | 5, 4, 5 | 80 | 61–100 |
| D | 2, 1, 2 | 3 | 0–10 |
| E | YZ kullanılmadı | uygulanmaz | — |

## Durum

**Faz 4 — Sistematik test ve kalite güvencesi** devam ediyor. Ekip, görev, YZ kaydı, puanlama, onay
ve Markdown beyanı uçtan uca çalışıyor; CI kalite kapısı (K2) engelleyici. Faz 4 işleri GitHub'daki
"Faz 4 Test ve Kalite Güvencesi" kilometre taşında.

| Faz | Kapsam | Durum |
| --- | --- | --- |
| 1 | Ekip, süreç, gereksinimler | Tamam |
| 2 | Kalite kapıları, test planı, risk, API kontratı | Tamam |
| 3 | Mimari, kodlama, kod incelemesi | Tamam |
| 4 | Test, McCabe, devreye alma | Devam ediyor |
| 5 | Rapor ve demo | — |

## Teknoloji

| Katman | Seçim |
| --- | --- |
| Frontend | React + TypeScript (Vite), Tailwind CSS |
| Backend | Node.js + Express + TypeScript |
| Veritabanı | PostgreSQL + Prisma ORM |
| Kimlik doğrulama | JWT (httpOnly çerez) + bcrypt, rol bazlı yetki |
| Dışa aktarma | Markdown + PDF (Puppeteer) |
| Test | Vitest, Supertest, Playwright, k6 |
| Kalite | ESLint (complexity ≤ 10), Prettier, SonarCloud, Husky, gitleaks, npm audit |
| Altyapı | Docker Compose, GitHub Actions, Render |

## Belgeler

| Belge | İçerik |
| --- | --- |
| [docs/gereksinimler.md](docs/gereksinimler.md) | Aktörler, FR-01–FR-16, NFR-01–NFR-09, use case'ler, kararlar (R-xx) |
| [docs/kalite-ve-test.md](docs/kalite-ve-test.md) | Kalite hedefleri, kalite kapıları K0–K5, test seviyeleri, TC-01–TC-23 |
| [docs/guvenlik.md](docs/guvenlik.md) | STRIDE tehditleri ve önlemleri |
| [docs/devreye-alma.md](docs/devreye-alma.md) | Ortamlar, Docker imajı, staging dağıtımı, geri alma, yedek |
| [docs/adr/](docs/adr/) | Faz 3 mimari kararları (ADR-001–004) |
| [openapi.yaml](openapi.yaml) | API kontratı (tek doğruluk kaynağı) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Çalışma şekli: dallar, issue/PR süreci, roller, kim onaylıyor |
| [docs/calisma-prensipleri.md](docs/calisma-prensipleri.md) | Çalışma prensipleri |

## Hızlı başlangıç (tek komut)

Yalnız [Docker Desktop](https://www.docker.com/products/docker-desktop/) gerekir.

```sh
git clone https://github.com/emirrkocakk/dir-defteri.git
cd dir-defteri
docker compose up --build
```

İlk derleme birkaç dakika sürer. Ardından uygulama **http://localhost:3000** adresinde açılır:
arayüz ve API (`/api`) aynı adrestedir, veritabanı migrasyonu açılışta otomatik uygulanır.
"Kayıt olun" ile bir hesap açıp ekip oluşturarak başlayabilirsiniz. `.env` dosyası isteğe bağlıdır;
yoksa `.env.example`'daki yerel değerler kullanılır. Durdurmak için `Ctrl+C`; verileri de silmek için
`docker compose down -v`.

3000 veya 5432 portu doluysa: `APP_PORT=8080 docker compose up --build` (uygulama portu) ya da
bilgisayardaki yerel PostgreSQL'i durdurun.

## Staging

`main` dalına birleşen her sürüm CI kontrolleri geçtikten sonra Render'a otomatik dağıtılır
([render.yaml](render.yaml)). Adres: **https://dir-defteri-staging.onrender.com** (ücretsiz plan: 15 dk
kullanılmayınca uyur, ilk açılış ~1 dk sürebilir). Dağıtım akışı, geri alma ve
yedek için [docs/devreye-alma.md](docs/devreye-alma.md).

Staging veritabanında demo verisi yoktur (seed yalnız yerelde çalışır). Denemek için **Kayıt olun**
bağlantısıyla hesap açıp bir ekip oluşturarak başlayın. Onay akışını görmek için ikinci bir hesapla
ekibe katılmak gerekir (kişi kendi kaydını onaylayamaz).

## Testleri çalıştırma

| Test | Komut | Not |
| --- | --- | --- |
| Backend birim + entegrasyon + kontrat | `npm test` | Veritabanı testleri için önce aşağıdaki test DB adımları |
| Backend kapsam | `npm --prefix backend run test:coverage` | Satır ≥ %70, `dir.ts` dal %100 eşiği |
| Frontend | `npm --prefix frontend test` | Vitest + Testing Library + MSW |
| Uçtan uca (E2E) | `npm --prefix e2e test` (duman seti: `npm --prefix e2e run test:smoke`) | Playwright; önce `docker compose up -d --build`, ilk seferde `npm --prefix e2e ci` ve `npm --prefix e2e exec -- playwright install chromium`. Ayrıntı: [docs/test/e2e.md](docs/test/e2e.md) |
| Lint | `npm run lint` ve `npm --prefix frontend run lint` | Karmaşıklık ≤ 10 |
| Performans (k6) | `k6 run perf/load-test.js` | Uygulama açıkken (`docker compose up`); staging ve Docker ile çalıştırma: [perf/README.md](perf/README.md) |

Veritabanı testleri için test DB'si:

```sh
docker compose up -d test-db
DATABASE_URL=postgresql://dir_user:dir_pass@localhost:5433/dir_test_db?schema=public npm --prefix backend run prisma:migrate
TEST_DATABASE_URL=postgresql://dir_user:dir_pass@localhost:5433/dir_test_db?schema=public npm test
```

Aynı adımlar her PR'da GitHub Actions'ta çalışır ([ci.yml](.github/workflows/ci.yml)).

## Geliştirme ortamı (Docker'sız uygulama)

Kodu değiştirirken anında yeniden yükleme için uygulamayı Node.js ile, yalnız veritabanını Docker'da
çalıştırın.

1. Node.js ve Docker Desktop'ı kurup depoyu klonlayın.
2. `.env.example` dosyasını `.env` olarak kopyalayın.
3. Bağımlılıkları ve PostgreSQL servislerini başlatın:

   ```sh
   npm ci
   npm ci --prefix backend
   npm ci --prefix frontend
   docker compose up -d db
   ```

4. Prisma sözleşmesini üretin, migrasyonu uygulayın ve sentetik başlangıç verisini yükleyin:

   ```sh
   npm --prefix backend run prisma:emit
   npm --prefix backend run prisma:migrate
   npm --prefix backend run db:seed
   ```

   Seed komutu 3 ekip, 8 test kullanıcısı ve 20 YZ kaydı üretir; sabit kimlikler sayesinde
   tekrar çalıştırılabilir. Veriler gerçek kişilere ait değildir. Prisma komutları kök `.env`
   dosyasındaki `DATABASE_URL` değerini kullanır; test veritabanı `TEST_DATABASE_URL` ile
   `localhost:5433` üzerinden ayrıdır.

   **Demo hesapları (yalnız yerel):** `seed.user01@dir-defteri.example` … `seed.user08@dir-defteri.example`,
   ortak parola `12345678`. Her ekipte bir lider ve üyeler vardır: 01, 04, 07 lider; 02–03, 05–06, 08
   üye (ekip 1: 01–03, ekip 2: 04–06, ekip 3: 07–08). Onay akışını denemek için aynı ekipten iki
   hesapla giriş yapın (kişi kendi kaydını onaylayamaz). Parola herkesçe bilindiği için seed
   staging'de ya da herkese açık bir ortamda çalıştırılmaz.

5. Backend'i başlatın: `npm --prefix backend run dev`. API `http://localhost:3000/api`
   altındadır ve her istek `openapi.yaml`'a göre doğrulanır. `.env`'deki `JWT_SECRET` en az 32
   karakter olmalıdır, aksi halde sunucu başlamaz. Frontend için ayrı terminalde
   `npm --prefix frontend run dev` (`http://localhost:5173`, `/api` isteklerini backend'e aktarır).
6. Testler için yukarıdaki "Testleri çalıştırma" bölümüne bakın.
7. Dal ve PR süreci için [CONTRIBUTING.md](CONTRIBUTING.md)'yi okuyun.

## Ekip

| Üye | Rol |
| --- | --- |
| Emir Koçak | Proje Yöneticisi / Scrum Master |
| Emir Bozpınar | Gereksinim & İş Analisti (+ geçici Test & Kalite) |
| Abdurrahman Gökçen | Backend Geliştirici |
| Onur Özcan | Frontend / UI Geliştirici |
| Emir Alagöz | DevOps & Güvenlik Sorumlusu |

Use case sahiplikleri ve onay kuralları: [CONTRIBUTING.md → Ekip ve roller](CONTRIBUTING.md#ekip-ve-roller).
