# ADR-001: Klasör yapısı

- **Durum:** Öneri
- **Tarih:** 2026-11-24
- **Bağlam:** NFR-05, NFR-06, K1

## Bağlam

Uygulama; React/TypeScript istemcisi, Express/TypeScript API'si ve PostgreSQL/Prisma veri
katmanından oluşur. İstemci ile API aynı `openapi.yaml` kontratına uymalıdır. Faz 3 ve 4'te
iki uygulama, testler ve CI birlikte geliştirilecek; temiz kurulum da `docker compose up` ile
çalışmalıdır. Açık [frontend PR'ı #20](https://github.com/emirrkocakk/dir-defteri/pull/20),
`frontend/` altında bağımsız `package.json` ve `package-lock.json` kullanıyor.

## Değerlendirilen seçenekler

### A. npm workspaces kullanan monorepo

- **Artıları:** Tek kilit dosyası ve ortak bağımlılık ağacıyla kurulum/CI sadeleşir; ortak
  kalite komutları kökten çalıştırılabilir.
- **Eksileri:** Açık frontend PR'ının bağımsız kilit dosyasını workspace'e taşımak gerekir;
  workspace yapılandırması ve hoisting davranışı eklenir. İstemci ve sunucu bağımlılıklarının
  yanlışlıkla birbirine karışma riski vardır.

### B. Tek Git deposunda bağımsız npm paketleri

- **Artıları:** Her uygulamanın bağımlılıkları ve kilit dosyası kendi paketinde kalır; mevcut
  frontend PR'ı yeniden paketlenmez. Kontrat değişiklikleri yine aynı depoda ve PR'da
  incelenebilir.
- **Eksileri:** CI her paketin bağımlılıklarını ayrı kurup test etmelidir; ortak komutları
  kökten yönlendirmek için açık script/CI adımları gerekir.

### C. İstemci ve API için ayrı depolar

- **Artıları:** Her uygulama bağımsız sürümlenip dağıtılabilir; bağımlılık ve erişim sınırları
  depolar düzeyinde ayrılır.
- **Eksileri:** Kontrat güncellemesi ve iki tarafın uyumlu sürümleri ayrı PR/depoya yayılır;
  test ve kalite kapılarını birlikte çalıştırmak, demo ortamını tek komutla kurmak zorlaşır.

## Karar

`backend/` ve `frontend/` paketlerini tek Git deposunda, npm workspaces olmadan bağımsız
paketler olarak tutacağız. Her paket kendi `package.json`, kilit dosyasını, çalışma zamanı ve
geliştirme bağımlılıklarını, test/lint komutlarını yönetir. CI iki paketi ayrı kurup doğrular;
Docker Compose kökte iki uygulamayı birlikte başlatır. `openapi.yaml` kökte API'nin tek
doğruluk kaynağı olarak kalır; istemci tipleri bu kontrattan üretilir, elle kopyalanmaz.
İstemci ve sunucu çalışma zamanı kodu birbirinden doğrudan içe aktarılmaz.

## Sonuçlar

- API kontratı ve ona bağlı iki uygulama değişikliği aynı depoda ve PR akışında incelenebilir.
- Frontend PR #20'nin bağımsız bağımlılık ağacı korunur; backend için ayrıca kilit dosyası
  tutulur.
- CI'da iki paketin lint/test komutları ayrı çalıştırılır; kök Docker Compose NFR-06'daki tek
  komutlu uygulama kurulumunu destekler.
- NFR-05 için iki paketin kalite komutları ve eşikleri ayrı ayrı K2'de doğrulanmalıdır.
