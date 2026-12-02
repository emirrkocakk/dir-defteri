# Kara Kutu Test Tasarımı ve Kayıtları (F4-09, #43)

Bu belge `#43` (F4-09) kapsamındaki **kara kutu test tasarımını** (Galin Bölüm 9: denklik sınıfları, sınır değer analizi, karar tablosu, durum geçişi ve yetki matrisi) içerir. Tüm beklenen değerler koddan değil, doğrudan `docs/gereksinimler.md`, `docs/guvenlik.md` ve `openapi.yaml` üzerinden **elle hesaplanmıştır**.

- **Test dosyası:** `backend/src/blackbox.test.ts` (Supertest + Vitest, `validateResponses: true`)
- **Kapsam:** `TC-46` – `TC-69` (mevcut `TC-02, TC-05, TC-10, TC-13, TC-16, TC-19–TC-24` ile tutarlı ve genişletilmiş)
- **Çalıştırma:** `npm --prefix backend test -- src/blackbox.test.ts` (entegrasyon satırları `TEST_DATABASE_URL` ile CI'daki `postgres:16-alpine` üzerinde koşar)

---

## 1. Denklik Sınıfları ve Sınır Değer Analizi (`TC-46` – `TC-55`)

| TC | Alan / Kural | Gereksinim | Geçersiz Sınıflar (Sınır Dışı) | Geçerli Sınırlar | Beklenen Sonuç |
| --- | --- | --- | --- | --- | --- |
| **TC-46** | D, I, R puanı | FR-07, TC-10 | `0`, `6`, `2.5`, `null`, `"3"` | `1`, `5` | Geçersizler `422 VALIDATION_ERROR`; `1` ve `5` kabul (`200`) |
| **TC-47** | Parola uzunluğu | FR-01, T1 | `7` karakter, `129` karakter | `8` karakter, `128` karakter | `7` ve `129` → `422 VALIDATION_ERROR`; `8` ve `128` → `201` |
| **TC-48** | Metin alanı (`prompt`) uzunluğu | FR-16 | `0` karakter (boş), `10.001` karakter | `1` karakter, `10.000` karakter | `10.000` → `201`; `10.001` ve boş → `422 VALIDATION_ERROR` |
| **TC-49** | Ekip üye sayısı (`minMembers`–`maxMembers`) | FR-02, R-16 | `min=1`, `max=21`, `min=6 > max=5` | `min=2, max=2`, `min=5, max=7` (+ değerlendirici sayılmaz) | Geçersizler `422`; geçerliler `201`; değerlendirici üye sınırını doldurmaz |
| **TC-50** | Davet süresi | FR-02, TC-03 | Tam `7 gün` (`0 ms` kaldı), `8. gün` (`-1 gün`) | `7 gün − 1 ms` | `7 gün − 1 ms` geçerli; tam `7 gün` ve `8. gün` süresi dolmuş (`410 INVITE_EXPIRED`) |
| **TC-51** | Giriş hız sınırı (`e-posta + IP`) | FR-01, T1, TC-02 | `6.` deneme (doğru parolayla bile) | `1.–5.` hatalı deneme | `1.–5.` → `401 UNAUTHENTICATED`; `6.` → `429 RATE_LIMITED` |
| **TC-52** | DIR bant sınırları (V2) | FR-08, R-20, TC-24 | — | `(1,1,1)=0`, `(1,3,4)=9` (Bant 1) \| `(1,3,5)=12`, `(2,4,5)=32` (Bant 2) \| `(3,3,5)=36`, `(3,5,5)=60` (Bant 3) \| `(4,4,5)=64`, `(5,5,5)=100` (Bant 4) | `Floor(0.8·D·I·R)` ve 4 bant (`0-10`, `11-35`, `36-60`, `61-100`) birebir eşleşir |
| **TC-53** | E-posta biçimi ve `studentNo` uzunluğu | FR-01, NFR-07 | `"gecersiz-eposta"`, `studentNo` `21` karakter | Geçerli e-posta, `studentNo` yok veya `20` karakter | Geçersizler `422`; geçerliler `201` |
| **TC-54** | Faz numarası ve tarih aralığı | FR-03, R-12 | `number=0`, `number=6`, `startDate > endDate` | `number=1`, `number=5`, `startDate === endDate` | Geçersizler `422`; geçerliler `201` |
| **TC-55** | Araç `other` koşulu | FR-05, TC-05 | `tool="other"` + `toolOther` eksik/boş | `tool="other"` + `toolOther="Cursor"` | Eksik/boş → `422 VALIDATION_ERROR`; dolu → `201` |

---

## 2. Karar Tablosu — DIR Puanı, Veto ve Öncelik Sırası (`TC-56` – `TC-60`)

Öncelik sırası (`docs/gereksinimler.md` FR-06, FR-08, FR-09, R-20):
1. `noAiUsed = true` ise diğer tüm bayraklardan bağımsız sonuç **"uygulanmaz"** (`applicable: false`).
2. `privacyVeto = true` ise `D = 1` kabul edilir, `vetoed = true`, `DIR% = 0`, `VETO_PRIVACY` uyarısı eklenir.
3. `highRisk = true` ve `R < 4` ise `vetoed = true`, `DIR% = 0`, `VETO_LOW_REVIEW` uyarısı eklenir (2. ve 3. birlikte sağlanırsa iki uyarı da döner).
4. Aksi halde normal skor: `Math.floor((d * i * r * 8) / 10)`.

| TC | `noAiUsed` | `privacyVeto` | `highRisk` | `R < 4` | Beklenen `applicable` | Beklenen `d` | Beklenen `DIR%` / Bant | Beklenen `vetoed` | Beklenen Uyarılar |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | --- | :---: | --- |
| **TC-56** | **E** | E / H | E / H | E / H | `false` | — | uygulanmaz | — | — |
| **TC-57** | H | **E** | **E** | **E** (`R=3`) | `true` | `1` | `0` · `0-10` | `true` | `VETO_LOW_REVIEW`, `VETO_PRIVACY` |
| **TC-58** | H | **E** | H | H (`R=5`) | `true` | `1` | `0` · `0-10` | `true` | `VETO_PRIVACY` |
| **TC-59** | H | H | **E** | **E** (`R=3`) / H (`R=4`) | `true` | girdi `d` | `R=3 → 0 (0-10)` / `R=4 → normal` | `true` / `false` | `VETO_LOW_REVIEW` / `[]` |
| **TC-60** | H | H | H | E (`R=3`) | `true` | girdi `d` | `(4,4,3) → 38 (36-60)` | `false` | `[]` |

---

## 3. Durum Geçişi Diyagramı ve Geçiş Tablosu (`TC-61` – `TC-65`)

```mermaid
stateDiagram-v2
    [*] --> draft: POST /tasks/{taskId}/ai-records
    draft --> pending_review: POST /submit (puanlı)
    pending_review --> approved: POST /review (approve, başka üye)
    pending_review --> changes_requested: POST /review (request_changes + açıklama)
    changes_requested --> pending_review: POST /submit (sahibi)
    approved --> pending_review: PATCH veya PUT /score (APPROVAL_RESET, FR-15)
```

| TC | Başlangıç Durumu | Eylem | Koşul | Beklenen Sonuç / Yeni Durum |
| --- | --- | --- | --- | --- |
| **TC-61** | `draft` | Puanla → `submit` → başka üye `approve` | Geçerli ana akış | `200`, `draft → pending_review → approved` |
| **TC-62** | `pending_review` | `request_changes` (açıklamalı) → sahibi `PATCH` → `submit` → `approve` | Geçerli düzeltme döngüsü | `200`, `pending_review → changes_requested → pending_review → approved` |
| **TC-63** | `approved` | Sahibi `PATCH` veya `PUT /score` | FR-15, R-14 | `200`, yeni durum `pending_review`, uyarıda `APPROVAL_RESET` |
| **TC-64** | `draft` / `approved` | `draft` üzerinde `review`; `approved` üzerinde `submit` veya `review`; puansız `draft` üzerinde `submit` | Geçersiz geçişler | `409 INVALID_STATUS` (puansız submit → `409 SCORE_REQUIRED`) |
| **TC-65** | `pending_review` / `changes_requested` | `pending_review` üzerinde tekrar `submit`; `changes_requested` üzerinde `review`; açıklamasız `request_changes` | Geçersiz geçiş / eksik alan | `409 INVALID_STATUS` / `422 VALIDATION_ERROR` |

---

## 4. Yetki Matrisi — Rol × Uç (`TC-66` – `TC-69`)

| Uç | Lider | Üye | Kayıt Sahibi | Değerlendirici | Başka Ekip (IDOR) | TC |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| `POST /teams/{id}/phases` | `201` | `403` | — | `403` | `404` | **TC-66** |
| `POST /teams/{id}/invites` | `201` | `403` | — | `403` | `404` | **TC-66** |
| `POST /teams/{id}/tasks` | `201` | `403` | — | `403` | `404` | **TC-66** |
| `GET /teams/{id}`, `/phases`, `/tasks`, `/ai-records/{id}` | `200` | `200` | `200` | `200` | `404` | **TC-67, TC-69** |
| `GET /teams/{id}/review-queue` | `200` | `200` | `200` (kendi kaydı yok) | `200 []` | `404` | **TC-67, TC-69** |
| `POST /tasks/{id}/ai-records` | `201` (atanmışsa) | `201` (atanmışsa) | — | `403` | `404` | **TC-67** |
| `PATCH /ai-records/{id}`, `PUT /score`, `POST /submit` | `403` (sahip değilse) | `403` (sahip değilse) | `200` | `403` | `404` | **TC-68, TC-67** |
| `POST /ai-records/{id}/review` | `200` (sahip değilse) | `200` (sahip değilse) | `403 SELF_REVIEW_FORBIDDEN` | `403` | `404` | **TC-68, TC-67** |
| `GET /teams/{id}/declaration/summary` | `200` | `403` | — | `403` | `404` | **TC-67, TC-69** |
