# Çalışma prensipleri

[CONTRIBUTING.md](../CONTRIBUTING.md) **nasıl** çalıştığımızı anlatır (dal, PR, onay). Bu dosya **neden**
öyle çalıştığımızı anlatır: kararsız kaldığınızda başvuracağınız ilkeler. Bu ders kaliteyi
notlandırıyor; aşağıdakiler kalitenin günlük işe dönüşmüş hâlidir.

## 1. Kalite pazarlık konusu değil, kapsam pazarlık konusu

Demir Üçgen'de zaman (faz tarihleri) ve kaynak (5 kişi) sabit. Sıkıştığımızda testleri, incelemeyi
ya da güvenliği kırpmayız; **kapsamı** daraltırız: önce "Could", sonra "Should" gereksinimler
ertelenir. "Testini sonra yazarız" diye bir iş yoktur.

## 2. Hata ne kadar erken, o kadar ucuz

Gereksinimde 1 birim olan düzeltme maliyeti operasyonda ~110 katına çıkar. Bu yüzden:

- Belirsiz bir gereksinimle karşılaşırsanız kodlamayı bırakıp sorun; tahminle doldurmayın.
  Kararı `docs/gereksinimler.md`'ye R-xx olarak yazın.
- Her sprintte gereksinim ve tasarım gözden geçirmesine en az 1 saat ayrılır.
- Her hata düzeltmesi, o hatayı yakalayan bir regresyon testiyle gelir.

## 3. Önce kontrat, sonra kod

API'nin tek doğruluk kaynağı `openapi.yaml`'dır. Bir uç değişecekse önce kontrat PR'ı açılır,
frontend ve backend sorumlusu onaylar, sonra iki taraf paralel kodlar. Kontrata uymayan istek ve
yanıtları express-openapi-validator yakalar; "bende çalışıyordu" tartışması yaşanmaz.

## 4. Önce test, beklenen değer gereksinimden

Yeni davranışın testi aynı PR'da yazılır. Beklenen değer **gereksinimden elle hesaplanır**, kodun
çıktısından kopyalanmaz; aksi halde test kodun hatasını onaylar. Örnek: senaryo D (2,1,2) için
beklenen değer `3.2`'dir, çünkü 2 × 1 × 2 × 0,8 = 3,2; kod `3.2000000000000006` üretiyorsa hata
koddadır, testte değil.

## 5. İzlenebilirlik: her şeyin bir kimliği var

Gereksinim (FR/NFR) → use case (UC) → issue → dal → PR → test case (TC) zinciri kopmaz. Issue
başlığında, dal adında ve PR açıklamasında kimlik yazılır. Böylece "bu kod neden var?" ve "bu
gereksinim test edildi mi?" sorularının cevabı her zaman bulunabilir.

## 6. Küçük ve sık

Küçük PR hızlı ve dikkatli incelenir; 1000 satırlık PR'a "LGTM" yazılır. Bir PR tek bir işi yapar.
Bir iş iki günden uzun sürecekse bölün. Panoda kişi başı en fazla 2 iş "Devam ediyor"da durur:
yarım iş biriktirmek yerine bitirip sonraki işe geçeriz.

## 7. İnceleme bir kalite kapısıdır, formalite değil

İnceleyen kişi kodu çalıştırıp anlamaktan sorumludur; onay veren de hatanın ortağıdır. Kontrol
listesi: okunabilirlik, hata yönetimi, yetki kontrolü, test var mı. Eleştiri koda yapılır, kişiye
değil; yorumlar soru ya da öneri biçiminde yazılır ("Burada ekip kimliği kontrol ediliyor mu?").
Ürünümüzün kuralı bizim için de geçerli: **kimse kendi işini onaylamaz.**

## 8. Güvenlik varsayılan olarak açık

En büyük riskimiz başka ekibin verisine erişim (T6, IDOR). Her sorgu merkezi katmanda ekip
kimliğiyle sınırlanır; tek tek uçlarda "unutmamaya" güvenmeyiz. Rol ve sahiplik yalnız sunucuda
okunur. Gizli bilgi repoya girmez. Şüphede kalırsanız daha kısıtlayıcı olanı seçin ve
DevOps & Güvenlik sorumlusuna sorun.

## 9. Ölçemediğimizi iyileştiremeyiz

Kalite hedeflerimiz sayıdır: karmaşıklık ≤ 10, backend kapsamı ≥ %70, DIR modülü dal kapsamı %100,
p95 ≤ 500 ms. Bunları kişiler değil CI kontrol eder. Bir eşik bizi yavaşlatıyorsa eşiği sessizce
gevşetmeyiz; retrospektifte konuşup kararı yazıya geçiririz.

## 10. YZ kullanımı şeffaftır

Bu proje, YZ kullanımını beyan etmeyi kolaylaştıran bir araç; biz de aynı disipline uyarız.
Claude, ChatGPT, Copilot ile yapılan her anlamlı iş PR şablonundaki **YZ kullanımı (DIR)**
bölümüne ve DIR Defteri'ne kaydedilir: ne istendi, ne üretildi, neyi değiştirdik ya da reddettik,
nasıl doğruladık. YZ'nin ürettiği kod, insanın yazdığı kodla aynı incelemeden ve testlerden geçer;
"YZ yazdı" bir gerekçe değildir.

## 11. Belgelenmeyen karar alınmamış sayılır

Mimari kararlar `docs/adr/` altında ADR olarak, gereksinim kararları `docs/gereksinimler.md`'de
R-xx olarak yazılır. WhatsApp'ta alınan karar, repoya yazılana kadar geçerli değildir.

## 12. Takıldığınızda yazın

Yarım saatten fazla takıldıysanız WhatsApp'a yazın ya da issue'ya `engelli` etiketi ekleyip neyi
beklediğinizi belirtin. Sessizce takılı kalmak, ekibin en pahalı hatasıdır.
