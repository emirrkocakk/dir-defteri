# Güvenlik tehditleri ve önlemler (STRIDE, Faz 2)

Risk = olasılık (1–3) × etki (1–3). 6 ve üzeri olanların önlemi kodlamadan önce tasarıma girer.

| ID | STRIDE | Tehdit | Risk | Önlem | Doğrulama |
| --- | --- | --- | --- | --- | --- |
| T6 | I | Başka ekibin kayıtlarına ID ile erişim (IDOR) — OWASP A01 | 9 Kritik | Her sorgu oturumdaki kullanıcının ekip kimliğiyle sınırlanır (merkezi Prisma katmanı); UUID'ler | TC-16, yetki test seti |
| T1 | S | Parolaya kaba kuvvet / sızıntı listesiyle deneme | 6 | bcrypt (12), e-posta + IP başına 5 deneme / 15 dk hız sınırı, en az 8 karakter; hatalı e-posta ve hatalı parola aynı yanıtı verir | TC-02 |
| T2 | S | JWT'nin XSS ile çalınması | 6 | httpOnly + Secure + SameSite çerez; 1 saat ömür; localStorage yok | ZAP, kod incelemesi |
| T4 | E | Kendi kaydını onaylama / istemciden rol gönderme | 6 | Rol ve sahiplik yalnız sunucuda, DB'den | TC-13 |
| T9 | T/I | Saklanan XSS; PDF üretiminde HTML enjeksiyonu ile SSRF | 6 | React kaçışlaması; DOMPurify; Puppeteer ağ erişimi kapalı | Zararlı girdi birim testi, ZAP |
| T13 | I | `.env` veya anahtarın açık repoya commit edilmesi | 6 | `.gitignore`, `.env.example`, CI'da gitleaks; sızan anahtar yenilenir | K2 |
| T7 | I | Kullanıcının komut alanına anahtar/kişisel veri yapıştırması | 6 | FR-16 tarama + uyarı; alan sınırı; KVKK aydınlatma metni | TC-17 |
| T3 | T | Onaylı kaydın sessizce değiştirilmesi | 4 | FR-15 + FR-14 | TC-14 |
| T10 | D | Art arda büyük PDF istekleriyle kilitlenme | 4 | Kullanıcı başına hız sınırı; 30 sn zaman aşımı | k6 |
| T12 | T | Zafiyetli npm bağımlılığı | 4 | Dependabot, `npm audit` (K2), kilit dosyası | K2 |
| T8 | T | SQL enjeksiyonu | 3 | Yalnız Prisma parametrik sorgular; ham SQL yasak | SonarCloud |
| T11 | E | Değerlendiricinin yazma yetkisi kazanması | 3 | Rol tabanlı yetki ara katmanı; değerlendirici yalnız GET | TC-18 |
| T5 | R | Kaydı girdiğini inkar | 2 | Kayıt ve onay işlemleri denetim günlüğüne (kullanıcı, zaman, işlem, değişen alanlar; IP tutulmaz — NFR-07, R-18) | Entegrasyon testi |
