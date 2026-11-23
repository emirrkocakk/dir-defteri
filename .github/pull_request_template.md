Closes #
Gereksinim: <!-- FR-xx / UC-xx / TC-xx -->

## Ne değişti

## Nasıl test edildi
<!-- Hangi testler eklendi/çalıştırıldı; beklenen değerler hangi gereksinimden hesaplandı -->

## Ekran görüntüsü (arayüz değiştiyse)

## YZ kullanımı (DIR)
<!-- YZ kullanmadıysanız "Kullanılmadı" yazın. -->
- **Araç:**
- **Ne istendi:**
- **Ne üretildi:**
- **Neyi değiştirdim / reddettim:**
- **Nasıl doğruladım:**
- **D / I / R:** _ / _ / _

## Kontrol listesi
- [ ] Hedef dal `develop` (sürüm PR'ı değilse)
- [ ] PR başlığı Conventional Commits biçiminde (`feat:`, `fix:`, `test:`, `docs:`, `chore:`)
- [ ] Gerekli inceleyiciler *Reviewers*'a eklendi (CONTRIBUTING.md → Kim onaylıyor?)
- [ ] Yeni davranışın testi bu PR'da; beklenen değerler gereksinimden elle hesaplandı
- [ ] Yeni fonksiyonlarda karmaşıklık ≤ 10
- [ ] API değiştiyse önce `openapi.yaml` güncellendi
- [ ] Veritabanı şeması değiştiyse Prisma migrasyonu eklendi
- [ ] `.env`, şifre, anahtar ya da gerçek kişisel veri eklenmedi

### Güvenlik (kimlik doğrulama, veri erişimi, dışa aktarma değiştiyse)
- [ ] Yeni sorgular ekip kimliğiyle sınırlı; başka ekibin kaynağı 404 dönüyor
- [ ] Rol ve sahiplik sunucuda veritabanından okunuyor
- [ ] Kullanıcı metni Markdown/PDF'e girerken temizleniyor
