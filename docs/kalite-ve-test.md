# Kalite hedefleri, kalite kapıları ve test (Faz 2'den)

## Kalite hedefleri
| Faktör (McCall) | Metrik | Hedef | Araç | Gereksinim |
| --- | --- | --- | --- | --- |
| Doğruluk | DIR modülünde dal kapsamı; ders senaryoları | %100; 5/5 | Vitest coverage | FR-08, FR-09, NFR-02 |
| Güvenilirlik | Aylık erişilebilirlik; kritik açık hata | ≥ %99; teslimde 0 | UptimeRobot, GitHub Issues | NFR-09 |
| Verimlilik | API p95 (50 sanal kullanıcı) | ≤ 500 ms | k6 | NFR-03 |
| Bütünlük | Yüksek/kritik güvenlik bulgusu; yetki testleri | 0; %100 geçer | npm audit, SonarCloud | NFR-01, NFR-07 |
| Kullanılabilirlik | İlk kaydı ≤ 3 dk'da tamamlayan oran | ≥ %80 (≥ 5 kişi) | Kullanılabilirlik testi | NFR-04 |
| Bakım yapılabilirlik | Fonksiyon başına karmaşıklık; tekrar | ≤ 10; ≤ %3 | ESLint, SonarCloud | NFR-05 |
| Test edilebilirlik | Backend satır kapsamı | ≥ %70 | Vitest coverage | NFR-05 |
| Taşınabilirlik | Kurulum adımı | 1 komut | `docker compose up` | NFR-06 |

## Kalite kapıları
| Kapı | Geçme ölçütü | Kontrol | Kalırsa |
| --- | --- | --- | --- |
| K0 Hazır tanımı | Issue'da kabul kriteri ve UC/FR kimliği var | Sprint planlama | Sprint'e alınmaz |
| K1 Yerel kontrol | ESLint + Prettier hatasız; değişen dosyaların birim testleri geçiyor | Husky pre-commit | Commit oluşmaz |
| K2 CI hattı | Derleme; birim, entegrasyon, kontrat testleri; backend kapsamı ≥ %70, DIR modülü dal %100; karmaşıklık ≤ 10; npm audit'te yüksek/kritik yok; gitleaks temiz | GitHub Actions + SonarCloud | PR birleştirilemez |
| K3 Kod incelemesi | En az 1 onay + kontrol listesi (okunabilirlik, hata yönetimi, yetki kontrolü, test); `openapi.yaml` değişiyorsa frontend ve backend sorumlusunun onayı | PR, CODEOWNERS | PR yazarına döner |
| K4 Staging | `main`'e birleşen sürüm otomatik dağıtılır; Playwright duman testleri (giriş, kayıt ekleme, puanlama, dışa aktarma) | Actions → Render | Geri alınır, issue açılır |
| K5 Faz teslimi | "Must" kabul testleri geçti; kritik/yüksek açık hata yok; doküman ve README güncel | Sprint gözden geçirme | Kapsam daraltılır |

Eşikler ilk sprintte "uyarı", ikinci sprintten itibaren "engelleyici".

## Test seviyeleri
| Seviye | Kapsam | Araç | Ne zaman |
| --- | --- | --- | --- |
| Birim | DIR hesabı, veto, doğrulayıcılar (dal kapsamı, McCabe temel yol, denklik sınıfı, sınır değer) | Vitest | Her PR |
| Entegrasyon | API + DB, yetki, durum geçişleri | Supertest + test DB (Docker) | Her PR |
| Kontrat | Uçların `openapi.yaml`'a uyumu | express-openapi-validator + Supertest | Her PR |
| Uçtan uca | Use case akışları | Playwright | Duman seti her dağıtımda; tam set Faz 4 |
| Kabul | Must kabul kriterleri (Given/When/Then) | Playwright + elle | Faz tesliminden önce |
| Performans | NFR-03 | k6 (50 VU, 5 dk) | Faz 4 |
| Güvenlik | `docs/guvenlik.md` | SonarCloud, npm audit, gitleaks, OWASP ZAP baseline | Statik her PR, dinamik Faz 4 |

DIR modülünün dal kapsamı eşiğini yerelde doğrulamak için: `npm --prefix backend run test:coverage`.

Test verisi: her çalıştırma temiz şema + sabit tohum (3 ekip, 8 kullanıcı, 20 kayıt). Gerçek kişisel veri kullanılmaz.
Hata önemi: Kritik (veri kaybı, güvenlik açığı, yanlış DIR puanı) 48 saatte; Yüksek aynı sprintte düzeltilir; her düzeltme regresyon testiyle gelir.

## Test case'ler
| ID | Gereksinim | Seviye | Girdi | Beklenen |
| --- | --- | --- | --- | --- |
| TC-01 | FR-01 | Uçtan uca | Geçerli e-posta + 8+ karakter parola ile kayıt, sonra giriş | Giriş başarılı, panoya yönlendirme |
| TC-02 | FR-01 | Entegrasyon | Aynı hesaba 5 kez yanlış parola | 6. denemede 429; 15 dk sonra tekrar denenebilir |
| TC-03 | FR-02 | Entegrasyon | 8 gün önceki davet bağlantısı | Ret, "bağlantının süresi doldu" |
| TC-04 | FR-03, FR-04 | Entegrasyon | Lider görev oluşturur, 2 üye atar, yüksek riskli işaretler | Görev iki panoda, risk bayrağı true |
| TC-05 | FR-05 | Entegrasyon | YZ kaydı, araç alanı boş | 422, alan hatası; kayıt oluşmaz |
| TC-06 | FR-08, NFR-02 | Birim | Senaryo A: (1,1,1) | 0 (0,8 aşağı yuvarlanır); bant 0–10 |
| TC-07 | FR-08, NFR-02 | Birim | Senaryo B/C: (5,4,5) | 80; bant 61–100 |
| TC-08 | FR-08, NFR-02 | Birim | Senaryo D: (2,1,2) | 3 (3,2 aşağı yuvarlanır); bant 0–10 |
| TC-09 | FR-06, NFR-02 | Birim | Senaryo E: "YZ kullanılmadı" (yüksek riskli olsa da) | "uygulanmaz", puan ve bant hesaplanmaz; veto uygulanmaz |
| TC-10 | FR-07 | Birim | D=0, 6, 2,5, boş; D=1 ve D=5 | 0/6/2,5/boş → 422; 1 ve 5 kabul (V2'de değişmedi) |
| TC-11 | FR-09 | Birim | Yüksek riskli: (5,5,3) ve (5,5,4) | 0 + veto uyarısı, bant 0–10; 80, bant 61–100 |
| TC-12 | FR-08 | Birim | (2,1,2) ve (4,4,4) sonucu metin olarak | Tam "3" ve "51" (tam sayı); "3.2", "51.2" ya da 3.2000000000000006 değil |
| TC-13 | FR-10 | Entegrasyon | Sahibi kendi kaydını onaylamaya çalışır | 403; durum değişmez |
| TC-14 | FR-15 | Entegrasyon | Onaylı kayıtta çıktı özeti düzenlenir | Durum "onay bekliyor"; geçmişe yazılır |
| TC-15 | FR-11 | Entegrasyon | Fazda 3 onaylı + 1 bekleyen; Markdown dışa aktarım | 3 kayıt; bekleyen için uyarı |
| TC-16 | NFR-01 | Entegrasyon (güvenlik) | Ekip A üyesi Ekip B'nin kaydını ID ile ister | 404 |
| TC-17 | FR-16 | Entegrasyon | Komut alanında `sk-` ile başlayan anahtar benzeri metin | Kayıt öncesi uyarı; onaylanmadan kaydedilmez |
| TC-18 | FR-13 | Entegrasyon (güvenlik) | Değerlendirici kayıt güncellemeye çalışır | 403 |
| TC-19 | FR-10 (R-13) | Entegrasyon | Puanlanmamış taslak kayıt onaya gönderilir | 409 `SCORE_REQUIRED`; durum taslak kalır |
| TC-20 | FR-15 (R-14) | Entegrasyon | Onaylı kaydın puanı değiştirilir | Durum "onay bekliyor"; `APPROVAL_RESET` uyarısı; geçmişe yazılır |
| TC-21 | FR-06 (R-15) | Entegrasyon | YZ kaydı olan görev "YZ kullanılmadı" yapılır | 409 `TASK_HAS_RECORDS`; görev değişmez |
| TC-22 | FR-11 (R-08, R-17) | Entegrasyon | Tek üyeli (yalnız lider) ekipte 1 bekleyen kayıt; Markdown dışa aktarım | Kayıt "onaysız" etiketiyle beyanda |
| TC-23 | FR-02 (R-16) | Entegrasyon | 5 üyeli ekip (varsayılan 5–7); sonra maxMembers dolu ekibe davetle katılma | İlki `TEAM_INCOMPLETE` uyarısız; ikincisi 409 `TEAM_FULL` |
| TC-24 | FR-08 (R-20) | Birim | Bant sınırları: (1,3,4), (1,3,5), (2,4,5), (3,3,5), (3,5,5), (4,4,5) | 9 → 0–10; 12 → 11–35; 32 → 11–35; 36 → 36–60; 60 → 36–60; 64 → 61–100 |
| TC-25 | FR-09, FR-16 (R-20) | Entegrasyon | Komutta `sk-` ile başlayan anahtar benzeri metin, uyarı onaylanarak kaydedilir; sonra (4,5,5) ile puanlanır | D = 1 kaydedilir; DIR% 0, `VETO_PRIVACY` uyarısı, bant 0–10 |

Henüz testi olmayan: FR-12, FR-14 (Faz 4'te eklenecek).
