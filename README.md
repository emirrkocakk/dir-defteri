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

**DIR puanı:** Her kayıt D, I, R için 1–5 arası puanlanır; `DIR% = D × I × R × 0,8`.
Yüksek riskli görevde R < 4 ise puan 0'dır (veto). "YZ kullanılmadı" görevlerde sonuç "uygulanmaz"dır.

| Senaryo | D, I, R | DIR% |
| --- | --- | --- |
| A | 1, 1, 1 | 0,8 |
| B, C | 5, 4, 5 | 80,0 |
| D | 2, 1, 2 | 3,2 |
| E | YZ kullanılmadı | uygulanmaz |

## Durum

**Faz 3 — Mimari ve kodlama** başlıyor. Gereksinimler, kalite planı ve API kontratı hazır; iskelet
henüz kurulmadı.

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

> İskelet kurulunca (Faz 3, Görev 2) burası doldurulacak. Hedef: tek komutla çalıştırma
> (`docker compose up`, NFR-06).

Şimdilik:

1. [GitHub Desktop](https://desktop.github.com/)'u kurun ve repoyu klonlayın.
2. Dalın `develop` olduğunu kontrol edin.
3. Çalışmaya başlamadan önce [CONTRIBUTING.md](CONTRIBUTING.md)'yi okuyun.

## Ekip

| Üye | Rol |
| --- | --- |
| Emir Koçak | Proje Yöneticisi / Scrum Master |
| Emir Bozpınar | Gereksinim & İş Analisti (+ geçici Test & Kalite) |
| Abdurrahman Gökçen | Backend Geliştirici |
| Onur Özcan | Frontend / UI Geliştirici |
| Emir Alagöz | DevOps & Güvenlik Sorumlusu |

Use case sahiplikleri ve onay kuralları: [CONTRIBUTING.md → Ekip ve roller](CONTRIBUTING.md#ekip-ve-roller).
