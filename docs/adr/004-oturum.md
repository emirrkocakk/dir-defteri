# ADR-004: Oturum yönetimi

- **Durum:** Öneri
- **Tarih:** 2026-11-24
- **Bağlam:** FR-01, NFR-01, T1, T2, R-19

## Bağlam

API e-posta/parola ile giriş yapar. Tarayıcıda saklanan erişim bilgileri XSS ile çalınmamalı;
kimlik doğrulama tüm korumalı uçlarda sunucu tarafından yapılmalı ve hatalı girişler kaba
kuvvete karşı sınırlandırılmalıdır. API kontratı `session` adlı httpOnly çerezde JWT ve bir
saatlik oturum ömrü tanımlar.

## Değerlendirilen seçenekler

### A. Kısa ömürlü JWT, yenileme belirteci olmadan

- **Artıları:** Sunucu tarafında oturum/yenileme belirteci saklamayı gerektirmez; imza ve süre
  kontrolü tüm API sunucularında aynı şekilde yapılabilir; bir saatlik ömür çalınmış belirtecin
  geçerlilik süresini sınırlar.
- **Eksileri:** Süre dolunca kullanıcı yeniden giriş yapar; çıkış çerezi siler ancak önceden
  kopyalanmış JWT'yi süresi dolana kadar geçersiz kılamaz.

### B. Kısa ömürlü JWT ve yenileme belirteci

- **Artıları:** Kullanıcı daha uzun süre girişte kalabilir; erişim JWT'si kısa ömürlü tutulur.
- **Eksileri:** Yenileme belirteci saklama, döndürme, tekrar kullanım algılama ve iptal akışları
  gerektirir; veri modeli ve test kapsamını büyütür.

### C. Sunucu taraflı oturum kimliği

- **Artıları:** Oturum anında iptal edilebilir ve sunucuda merkezi olarak yönetilir.
- **Eksileri:** Paylaşılan oturum deposu ve her istekte ek sunucu tarafı durum kontrolü gerekir;
  API kontratındaki JWT yaklaşımından sapar.

## Karar

Yenileme belirteci olmayan, bir saatlik JWT kullanacağız. Girişte parola bcrypt maliyeti 12
ile doğrulanır; JWT yalnız gerekli kullanıcı kimliğini taşır, `session` adlı httpOnly,
Secure (üretimde), `SameSite=Lax` çerezine yazılır. Sunucu imzayı ve son kullanma zamanını her
korumalı istekte doğrular; rol ve üyelik gibi yetkiler JWT'den değil veritabanından alınır.
Çıkış çerezi aynı niteliklerle temizler. Hatalı e-posta ve parola aynı yanıtı verir; e-posta
+ IP başına 15 dakikada beş hatalı denemeden sonra 429 döndürülür.

## Sonuçlar

- XSS ile JavaScript'ten çerez okunamaz; SameSite ve üretimde Secure ayarları tarayıcı
  kaynaklı riskleri azaltır.
- Yenileme belirteci akışı ve ek oturum tablosu eklenmez; süresi dolan kullanıcı yeniden
  giriş yapar.
- Çıkış, sunucuda iptal değil tarayıcı çerezinin silinmesidir. Kopyalanmış JWT en fazla bir
  saat geçerli olabileceğinden daha uzun oturum/erken iptal gereksinimi çıkarsa ayrı karar
  alınmalıdır.
- Uygulama T1, T2 ve R-19 doğrulama davranışlarını ve API kontratındaki 401/429 yanıtlarını
  karşılamalıdır.
