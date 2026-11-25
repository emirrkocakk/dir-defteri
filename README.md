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

**Faz 3 — Mimari ve kodlama** devam ediyor. Gereksinimler, kalite planı, API kontratı ve backend
iskeleti hazır; Prisma veri modeli ve DIR puanlama modülü geliştiriliyor.

| Faz | Kapsam | Durum |
| --- | --- | --- |
| 1 | Ekip, süreç, gereksinimler | Tamam |
| 2 | Kalite kapıları, test planı, risk, API kontratı | Tamam |
| 3 | Mimari, kodlama, kod incelemesi | Devam ediyor |
| 4 | Test, McCabe, devreye alma | — |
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
| [docs/adr/](docs/adr/) | Faz 3 mimari kararları (ADR-001–004) |
| [openapi.yaml](openapi.yaml) | API kontratı (tek doğruluk kaynağı) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Çalışma şekli: dallar, issue/PR süreci, roller, kim onaylıyor |
| [docs/calisma-prensipleri.md](docs/calisma-prensipleri.md) | Çalışma prensipleri |

## Kurulum

1. Node.js ve Docker Desktop'ı kurup depoyu klonlayın.
2. `.env.example` dosyasını `.env` olarak kopyalayın.
3. Bağımlılıkları ve PostgreSQL servislerini başlatın:

   ```sh
   npm ci
   npm ci --prefix backend
   docker compose up -d db test-db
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

5. Backend'i başlatın: `npm --prefix backend run dev`. API `http://localhost:3000/api`
   altındadır ve her istek `openapi.yaml`'a göre doğrulanır. `.env`'deki `JWT_SECRET` en az 32
   karakter olmalıdır, aksi halde sunucu başlamaz. Frontend için ayrı terminalde
   `npm --prefix frontend run dev` (`http://localhost:5173`, `/api` isteklerini backend'e aktarır).
6. Backend testlerini çalıştırın: `npm test`. Veritabanı testleri `TEST_DATABASE_URL`
   tanımlıysa çalışır; önce `docker compose up -d test-db`, sonra migrasyonu test veritabanına
   uygulayın (`DATABASE_URL` yerine test adresini vererek `npm --prefix backend run prisma:migrate`).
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
