# ADR-002: Veri modeli

- **Durum:** Kabul
- **Tarih:** 2026-11-24
- **Bağlam:** FR-02–FR-05, FR-14, NFR-07, R-12, R-15, R-18

## Bağlam

API kontratı ekip, üyelik, faz, görev, YZ kaydı, puan ve kayıt geçmişi arasında tutarlı
ilişkiler gerektirir. Ekipler birbirlerinin verisini göremez (NFR-01/T6); uygulama yalnız
gereksinimde izin verilen kişisel verileri tutar (NFR-07). Denetim kayıtlarında IP tutulmaz
(R-18). İleride görev, kayıt ve puan değişiklikleri aynı işlem içinde kaydedilmelidir.

## Değerlendirilen seçenekler

### A. PostgreSQL üzerinde ilişkisel, normalize edilmiş model

- **Artıları:** İlişkiler, benzersizlik ve yabancı anahtar kısıtları veritabanında korunur;
  ekip/üye/görev kapsamı sorgulanabilir; Prisma şeması ve migrasyonlar açıkça incelenebilir.
- **Eksileri:** İlişkili verileri yüklemek için join/sorgu tasarımı gerekir; her yeni ilişki
  şema ve migrasyon değişikliği gerektirir.

### B. Belge tabanlı veya JSON ağırlıklı model

- **Artıları:** Değişken alanlı kayıtlar tek belgede saklanabilir; başlangıçta bazı şema
  değişiklikleri azaltılabilir.
- **Eksileri:** Üyelik, sahiplik ve onay ilişkilerinin bütünlüğü uygulama koduna kayar; ekip
  izolasyonu ve çapraz kayıt sorguları daha zor doğrulanır; raporlama ve geçmişte alan bazlı
  değişiklikleri izlemek güçleşir.

### C. Kayıt ve puan verisini tek tabloda denormalize etmek

- **Artıları:** Bir kaydın metin ve puan alanları tek okumada alınabilir.
- **Eksileri:** Taslakta puan bulunmaması, puanın yeniden hesaplanması ve onay geçmişi gibi
  farklı yaşam döngüleri çok sayıda boş/tekrarlı alana yol açar; kayıt ile puan arasındaki
  kurallar veritabanında daha zor korunur.

## Karar

PostgreSQL ve Prisma ile ilişkisel modeli kullanacağız. Tüm kimlikler UUID olur. API'deki
varlıklar aşağıdaki gibi eşlenir:

- **User:** `id`, `name`, `email`, isteğe bağlı `studentNo` ve API'ye hiçbir zaman dönmeyen
  parola özeti. E-posta benzersizdir.
- **Team:** `id`, `name`, `course`, `term`, `minMembers`, `maxMembers`.
- **Membership:** `teamId`, `userId`, `role` (`lead`, `member`, `evaluator`); aynı ekipte
  kullanıcı başına en fazla bir üyelik bulunur. Rol ve sahiplik istek gövdesinden değil,
  veritabanından okunur. Üye sayısı hesaplanırken `evaluator` sayılmaz.
- **Phase:** `id`, `teamId`, `number`, `name`, `startDate`, `endDate`; aynı ekipte faz numarası
  tekrarlanamaz. Görev, fazına ve aynı ekibe bağlıdır.
- **Task:** `id`, `teamId`, `phaseId`, başlık/açıklama, isteğe bağlı son tarih, `highRisk` ve
  `noAiUsed`. `TaskAssignee`, görev ile atanmış ekip üyesi arasındaki çoktan çoğa ilişkiyi
  tutar; aynı atama tekrarlanamaz.
- **AiRecord:** `id`, `taskId`, `ownerId`, araç ve beyan alanları, durum, oluşturulma/güncellenme
  zamanları, isteğe bağlı inceleyen ve inceleme açıklaması. Kayıt yalnız kendi görevinde ve
  görev ekibinin üyesi olan bir sahip tarafından oluşturulabilir.
- **Score:** `AiRecord` ile bire bir ilişki; D/I/R değerleri ve gerekçeleri, `dirPercent` ve
  `vetoed`. Geçerli formül ve bantlar R-20 kararıyla güncellenen FR-08/FR-09 ve `openapi.yaml`
  ile aynı kaynaktan uygulanır; türetilen bant ayrı ve bağımsız bir değer olarak saklanmaz.
- **AuditLog:** `id`, `actorId`, hedef kayıt, işlem, değişen alanlar ve zaman. IP adresi
  tutulmaz; kayıt değişikliği ve denetim girdisi aynı veritabanı işlemi içinde yazılır.
- **Invite:** Davet akışını desteklemek için ekip, oluşturan üye, rol, sona erme ve kullanım
  zamanını tutar. Tek kullanımlık davet belirteci düz metin olarak saklanmaz.

Ekip kapsamı olan ilişkiler `teamId` ile birlikte doğrulanır; görev-faz ve kayıt-görev
ilişkilerinde ekipler arası bağ kurulmasına izin verilmez. Tekil kısıtlar (üyelik, atama,
ekipte faz numarası ve kayıt başına puan) veritabanında tanımlanır. Durum geçişi, onay sıfırlama
ve denetim kaydı gerektiren yazmalar tek transaction içinde yürütülür. Ham SQL kullanılmaz.

## Sonuçlar

- Prisma şeması ve migrasyon, API kontratındaki alanlar ile aynı kimlik ve ilişki kurallarını
  uygular.
- Ekip kapsamlı ilişkiler, NFR-01/T6 için merkezi izolasyon katmanında sorgulanabilir;
  yanlış ekip bağı veritabanı ilişki kısıtlarıyla da engellenir.
- FR-14/R-18 geçmişi denetlenebilir kılar; IP tutulmaması NFR-07 veri minimizasyonunu korur.
- `dirPercent` ve veto değerlerinin sözleşmeyle tutarlı üretilmesi gerekir. Formül/bant
  değişikliği R-20 ve kontrat güncellemesiyle birlikte ele alınmalıdır.
