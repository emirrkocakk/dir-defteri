# ADR-003: Ekip izolasyonu

- **Durum:** Kabul
- **Tarih:** 2026-11-24
- **Bağlam:** NFR-01, T6, TC-16

## Bağlam

Kullanıcıların birden fazla ekibi olabilir ve aynı API kaynağına UUID ile erişilebilir.
Başka bir ekibe ait kaynağın varlığının sızmaması için sorgular oturumdaki kullanıcının ekip
üyeliğine göre sınırlandırılmalı; bu kontrolün bir uçta unutulması veri sızıntısına yol açar.
Rol ve sahiplik de yalnız veritabanından belirlenmelidir.

## Değerlendirilen seçenekler

### A. Prisma client extension ile tenant scope

- **Artıları:** Sorgu davranışı Prisma istemcisine yakın bir yerde toplanır; doğrudan tenant
  alanı olan modeller için filtre eklemek kolaydır.
- **Eksileri:** Faz, görev ve YZ kaydı gibi ilişkili varlıkların bir kısmı ekip kimliğini
  doğrudan taşımaz; ilişki filtreleri, nested yazmalar ve transaction istemcilerinde kapsamın
  doğru uygulandığını kanıtlamak zorlaşır. Extension dışındaki sorgular yine risktir.

### B. Merkezi ekip kapsamlı uygulama/veri erişim katmanı

- **Artıları:** Üyelik doğrulaması, ekip kapsamlı kaynak bulma ve rol kontrolü tek bir
  sınırdan geçer; ilişkili modeller için aynı kural uygulanır. Uçlar ekip filtresi oluşturmaz.
- **Eksileri:** Bu katmandan kaçan doğrudan Prisma çağrıları risktir; veri erişim sınırı ve
  testleri disiplinle uygulanmalıdır.

### C. Express ara katmanında ekip/rol denetimi

- **Artıları:** İstek başına ortak kimlik doğrulama ve ön kontrol sağlar; route'lar bazı
  kontrolleri paylaşabilir.
- **Eksileri:** Kaynak kimliği route parametresinden bilinse bile ara katman kaynak-özel
  sorguyu ve bağlı nesnelerin ekip ilişkisini tek başına güvenli kılamaz. Route'ta ayrıca
  sorgu filtresi unutulabilir.

## Karar

Uygulama servislerinin kullandığı merkezi, ekip kapsamlı Prisma erişim katmanını kullanacağız.
Bu katman oturumdan gelen `userId` ve istenen `teamId` ile üyeliği veritabanından doğrular;
yetkisiz ekip üyeliğinde 404 döndürür. Kaynak aramaları kimlik yanında ekip kapsamını da
uygular; ekip kimliğini doğrudan taşımayan faz/görev/kayıt gibi varlıklar ilişkileri üzerinden
aynı kapsamda bulunur. Üye/lead/evaluator yetkileri veritabanındaki üyelikten okunur ve
eyleme göre servis katmanında denetlenir. HTTP route'ları doğrudan Prisma sorgusu veya kendi
ekip filtresini yazmaz.

TC-16 entegrasyon testi iki ekip ve üyeleri oluşturur; Ekip A kullanıcısının Ekip B'ye ait
YZ kaydı kimliğiyle yaptığı okumanın 404 verdiğini ve yanıtın başka ekibin verisini
içermediğini doğrular. Faz, görev ve ekip uçları için aynı izolasyon kuralı ilgili entegrasyon
testleriyle sınanır; denetim katmanının çağrılmadığı test kurulumları kabul edilmez.

## Sonuçlar

- Kaynak görünürlüğü ve rol kontrolü route'lara dağılmaz; T6 için tek denetim noktası oluşur.
- Veri erişim katmanı dışındaki doğrudan Prisma erişimleri kod incelemesinde engellenmeli ve
  testlerde aranmalıdır.
- Her yeni ekip-kapsamlı uçta doğru `userId`/`teamId` bağlamının aktarılması gerekir.
- Yetkisiz üye için 404, ekip içindeki yetersiz rol için 403 döndürülür; böylece kaynak varlığı
  sızdırılmaz ve API kontratı korunur.
