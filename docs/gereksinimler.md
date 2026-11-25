# Gereksinimler (Faz 1 + Faz 2 düzeltmeleri birleştirilmiş)

Kaynak: Faz 1 dokümanı, Faz 2 gözden geçirme bulguları (R-01–R-11) API kontratı kararları (R-12–R-19) ve DIR V2 kararı (R-20). Öncelik: MoSCoW.

## Aktörler
| Aktör | Açıklama |
| --- | --- |
| Ekip Üyesi | Görev alır, YZ kaydı girer, puanlar, başkalarının kayıtlarını onaylar |
| Ekip Lideri | Ekip Üyesi'nin tüm yetkileri + ekip/görev yönetimi ve dışa aktarma |
| Değerlendirici | Öğretim üyesi; davet edildiği ekibin kayıtlarını salt-okunur görür |

## Fonksiyonel gereksinimler
| ID | Gereksinim | Öncelik | UC |
| --- | --- | --- | --- |
| FR-01 | Kullanıcı e-posta ve parola (en az 8 karakter) ile kayıt olur ve giriş yapar | Must | UC-01 |
| FR-02 | Lider ekip oluşturur, üyeleri davet bağlantısıyla ekler (bağlantı 7 gün geçerli). En az/en çok üye sayısı ekip oluşturulurken ayarlanır, varsayılan 5–7; Değerlendiriciler sayılmaz (R-09, R-16) | Must | UC-01 |
| FR-03 | Lider fazları (numara 1–5, başlangıç ve bitiş tarihi) ve fazlara bağlı görevleri oluşturur, bir veya birden çok üyeye atar (R-12) | Must | UC-02 |
| FR-04 | Lider bir görevi "yüksek riskli" olarak işaretleyebilir | Must | UC-02 |
| FR-05 | Üye görev başına YZ kaydı ekler: araç, amaç, komut, çıktı özeti, insan müdahalesi, doğrulama kanıtı | Must | UC-03 |
| FR-06 | Üye bir görevi "YZ kullanılmadı" olarak işaretleyebilir; sonuç her zaman "uygulanmaz" (R-04). YZ kaydı olan görev bu şekilde işaretlenemez (R-15) | Should | UC-03 |
| FR-07 | Üye her kaydı D, I, R için 1–5 tam sayı ile puanlar ve her puana kısa gerekçe yazar | Must | UC-04 |
| FR-08 | DIR puanı (DIR%) = Floor(0,8 × D × I × R), aşağı yuvarlanmış tam sayı (0–100); tam sayılarla hesaplanır `Math.floor((d*i*r*8)/10)` (ör. (1,1,1) → 0; (2,1,2) → 3; (4,4,4) → 51). Puanla birlikte bandı gösterilir: 0–10, 11–35, 36–60, 61–100 (R-03, R-20) | Must | UC-04 |
| FR-09 | Veto iki durumda uygulanır, DIR% = 0 olur ve "veto" uyarısı gösterilir: (a) yüksek riskli görevde R < 4; (b) gizlilik vetosu, FR-16 uyarısı onaylanarak kaydedilen kayıtta D = 1 kabul edilir. Uyarı kodu (a) için `VETO_LOW_REVIEW`, (b) için `VETO_PRIVACY`; veto edilen kaydın bandı 0–10'dur. Veto yalnız YZ kaydı olan görevlere uygulanır (R-20) | Must | UC-04 |
| FR-10 | Sahibi puanlanmış kaydı onaya gönderir (R-13); kayıt sahibi dışında bir üye kaydı onaylar veya açıklamayla düzeltmeye gönderir; sahibi kendi kaydını onaylayamaz | Must | UC-05 |
| FR-11 | Lider seçilen faz için DIR beyanını Markdown ve PDF olarak dışa aktarır; yalnız onaylı kayıtlar dahil edilir. Tek istisna: ekipte kayıt sahibi dışında onaylayabilecek üye yoksa bekleyen kayıt "onaysız" etiketiyle girer (R-08, R-17) | Must | UC-06 |
| FR-12 | Ekip panosu üye başına görev, kayıt sayısı ve ortalama DIR% gösterir | Should | UC-07 |
| FR-13 | Lider bir Değerlendirici'yi salt-okunur erişimle davet eder | Should | UC-08 |
| FR-14 | Her kayıt değişikliğinin geçmişi tutulur (kim, ne zaman, ne değişti) — Could'dan Should'a yükseltildi (R-05) | Should | UC-05 |
| FR-15 | Onaylı kaydın içeriği veya puanı değişirse onay düşer ve kayıt yeniden "onay bekliyor" olur (R-05, R-14) | Must | UC-05 |
| FR-16 | Kayıt kaydedilirken metin gizli anahtar kalıplarına karşı taranır ve kullanıcı uyarılır; alan başına 10.000 karakter sınırı (R-06). Kullanıcı uyarıyı onaylayıp kaydederse kayıt kişisel veri / gizli belge içermiş sayılır: D = 1 olur ve gizlilik vetosu uygulanır (FR-09, R-20) | Should | UC-03 |

## Fonksiyonel olmayan gereksinimler (McCall faktörleri)
| ID | Gereksinim | Faktör |
| --- | --- | --- |
| NFR-01 | Parolalar bcrypt ile özetlenir; tüm uçlar yetki kontrolünden geçer; bir ekip başka ekibin verisini göremez | Bütünlük |
| NFR-02 | DIR hesabı dersteki 5 senaryoda beklenen sonucu birebir üretir | Doğruluk |
| NFR-03 | 50 sanal kullanıcıda API yanıtlarının p95 değeri ≤ 500 ms; sayfa ilk yüklemesi ≤ 2 sn (k6 + Lighthouse) (R-01) | Verimlilik |
| NFR-04 | Ekip dışından en az 5 katılımcının en az %80'i ilk kaydı yardımsız ≤ 3 dk'da tamamlar (R-02) | Kullanılabilirlik |
| NFR-05 | Fonksiyon başına siklomatik karmaşıklık ≤ 10; backend birim test kapsamı ≥ %70 | Bakım yapılabilirlik, Test edilebilirlik |
| NFR-06 | Uygulama `docker compose up` ile tek komutla ayağa kalkar | Taşınabilirlik |
| NFR-07 | Kişisel veri yalnız ad, e-posta ve öğrenci numarasıyla sınırlıdır (KVKK veri minimizasyonu) | Bütünlük |
| NFR-08 | Arayüz Türkçedir; masaüstü ve mobil tarayıcıda düzgün görünür | Kullanılabilirlik |
| NFR-09 | Ders dönemi boyunca aylık erişilebilirlik ≥ %99; günlük veritabanı yedeği; çökmede onaylanmış veri kaybolmaz (R-07) | Güvenilirlik |

## Use case özetleri
| UC | Ad | Aktör | Ana akış özeti | Alternatif akışlar |
| --- | --- | --- | --- | --- |
| UC-01 | Ekip ve proje oluşturma | Lider | Ekip adı/ders/dönem girilir → ekip oluşur, lider ilk üye olur → tek kullanımlık davet bağlantısı → davetli katılır | Aynı isim uyarısı; süresi dolmuş bağlantı reddi; üye sınırı doluysa ret; ekip eksikse "ekip eksik" uyarısı |
| UC-02 | Görev tanımlama ve atama | Lider | Faz seç → başlık, açıklama, son tarih → üye ata → gerekirse "yüksek riskli" | Son tarih faz bitişinden sonraysa uyarı; atama yoksa "atanmamış" listesi |
| UC-03 | YZ etkileşimini kaydetme | Üye | Görev → "YZ kaydı ekle" → araç, amaç, komut, çıktı özeti, insan müdahalesi, doğrulama kanıtı → taslak | Müdahale boşsa "pasif devretme" uyarısı (kayda izin verilir); "YZ kullanılmadı" seçimi; gizli anahtar uyarısı (FR-16) |
| UC-04 | DIR öz-puanlaması ve veto | Üye | 1–5 ölçeği ve seviye açıklamaları gösterilir → D, I, R + gerekçe → DIR% hesaplanır, bandıyla (0–10, 11–35, 36–60, 61–100) gösterilir → onaya gönder | Veto (yüksek risk, R<4 → 0; gizlilik vetosu, FR-16 uyarısı onaylanmışsa D = 1 → 0); geçersiz değer → 422; puansız kayıt onaya gönderilemez |
| UC-05 | Akran onayı ve doğrulama | Sahibi olmayan üye | Onay kuyruğu → kayıt, kanıt ve gerekçeleri incele → kontrol listesi → onayla | Açıklamayla düzeltmeye gönder; kendi kaydını onaylama engeli; onaylayacak başka üye yoksa "onaysız" etiketiyle dışa aktarılabilir (R-08) |
| UC-06 | DIR beyanını dışa aktarma | Lider | Faz ve biçim seç → onaylı kayıtlar görev bazında gruplanır → "İş / Görev N için DIR Beyanı" bölümleri + kullanılan araçlar kaynakça biçiminde → indir | Bekleyen kayıt varsa sayısını gösterip devam etmek isteyip istemediğini sorar |
| UC-07 | Ekip katkı panosu (Should) | Üye | Üye başına görev, kayıt sayısı, ortalama DIR% | — |
| UC-08 | Değerlendirici erişimi (Should) | Lider, Değerlendirici | Salt-okunur davet ve görüntüleme | Yazma girişimi → 403 |

## API kontratı kararları (R-12–R-19)
Faz 2 kontratı gözden geçirilirken bulunan boşluk ve çelişkiler için alınan kararlar. Ayrıntı: `openapi.yaml`.

| ID | Bulgu | Karar |
| --- | --- | --- |
| R-12 | Faz yalnız 1–5 tam sayıydı; FR-03 faz oluşturmayı, UC-02 "faz bitişinden sonra" uyarısını istiyordu | Faz ayrı bir varlık (numara, ad, başlangıç, bitiş); görev `phaseId` taşır |
| R-13 | `taslak → onay bekliyor` geçişini yapan uç yoktu | `POST /ai-records/{id}/submit`; puansız kayıt 409 `SCORE_REQUIRED` |
| R-14 | Onaylı kaydın yeniden puanlanması tanımsızdı | Puan değişikliği de onayı düşürür (FR-15 genişletildi) |
| R-15 | Kaydı olan görevin "YZ kullanılmadı" yapılması tanımsızdı | 409 `TASK_HAS_RECORDS`; tersine, işaretli göreve kayıt eklenemez (409 `TASK_MARKED_NO_AI`) |
| R-16 | Varsayılan ekip boyu 6–7 idi; proje ekibi 5 kişi | Varsayılan 5–7, alt sınır 2 (akran onayı için); Değerlendiriciler sayılmaz |
| R-17 | FR-11 "yalnız onaylı" ile R-08 "onaysız dışa aktarılabilir" çelişiyordu | Yalnız onaylı; R-08 tek istisna olarak korunur. Dışa aktarmadan önce `declaration/summary` ile sayım gösterilir (UC-06 onay sorusu) |
| R-18 | T5 denetim günlüğüne IP yazımı NFR-07 veri minimizasyonuyla çelişiyordu | IP tutulmaz; günlükte kullanıcı, zaman, işlem ve değişen alanlar tutulur |
| R-19 | Doğrulama hatalarının kodu belirsizdi (validator varsayılanı 400) | Şemaya uymayan her istek 422 `VALIDATION_ERROR`; başka ekibin kaynağı 404; yetersiz rol 403; gizli anahtar uyarısı onaylanmadan kayıt 422 `SECRET_PATTERN_DETECTED` |

## DIR V2 kararı (R-20)
Öğretim üyesinin DIR Framework V2'si puan hesabını, bantları ve veto kurallarını değiştirdi. Ekip kararı ve öğretim üyesi onayı bekleniyor.

| ID | Bulgu | Karar |
| --- | --- | --- |
| R-20 | FR-08 puanı bir ondalıkla veriyordu (ör. 0,8; 3,2); DIR V2 puanı aşağı yuvarlanmış tam sayı `Floor(0,8 × D × I × R)` olarak tanımlıyor, 4 bant (0–10, 11–35, 36–60, 61–100) ve gizlilik vetosu (kişisel veri / gizli belge → D = 1 ve veto) ekliyor | V2'ye geçilir. Puan `Math.floor((d*i*r*8)/10)` ile tam sayı hesaplanır, bandı gösterilir (FR-08). FR-16 uyarısı onaylanarak kaydedilen kayıtta D = 1 olur ve veto uygulanır (FR-09, FR-16). API'de bant aralık koduyla (`0-10`, `11-35`, `36-60`, `61-100`) döner; arayüz ve beyan V2 bant adını gösterir: Bant 1 (0–10) Pasif devretme, Bant 2 (11–35) Sınırlı katılım (elimizdeki V2 materyali bu bandı adlandırmadığı için ad ekipçe seçildi; V2 rehberi bir ad verirse onunla değiştirilir), Bant 3 (36–60) Etkin ve dengeli, Bant 4 (61–100) Üst düzey sorumluluk. Veto edilen kaydın puanı 0 olduğundan bandı da 0–10'dur; veto ayrıca `vetoed` ve uyarı koduyla belirtilir. Gizlilik vetosu, yüksek risk vetosundan ayrı `VETO_PRIVACY` uyarı koduyla döner; beyanda veto nedeni bu koda göre yazılır. Beyan çıktısı V2 şablonunu izler: süreç özeti, D/I/R gerekçeleri, skor ve bant, öğrenme soruları, taahhütname (FR-11). A1–A11, B1–B6, C1–C8 kontrol listesi kodlarının gerekçelere eklenmesi demodan sonraya ertelendi. Yüksek risk vetosu (R < 4) ve "YZ kullanılmadı" kuralı (FR-06) değişmez |
