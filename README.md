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
