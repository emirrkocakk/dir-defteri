# DIR Defteri — Frontend

React + TypeScript (Vite), Tailwind CSS, React Router. Arayüz Türkçedir (NFR-08).

## Komutlar

`frontend/` klasöründe çalıştırın (Node.js 22):

| Komut               | Ne yapar                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm install`       | Bağımlılıkları kurar                                                                                          |
| `npm run dev:mock`  | Backend olmadan çalışır; istekleri MSW sahte API'si karşılar                                                  |
| `npm run dev`       | Gerçek API'ye bağlanır: `/api` istekleri `http://localhost:3000`'e aktarılır (`API_URL` ile değiştirilebilir) |
| `npm run api:types` | `../openapi.yaml`'dan `src/api/schema.d.ts` tiplerini üretir                                                  |
| `npm test`          | Vitest + Testing Library testleri (MSW ile)                                                                   |
| `npm run lint`      | ESLint (karmaşıklık ≤ 10, NFR-05)                                                                             |
| `npm run format`    | Prettier                                                                                                      |
| `npm run build`     | Tipleri üretir, tip denetimi yapar, üretim derlemesi alır                                                     |

Mock modunda uydurma demo hesabı: `demo@ornek.edu.tr` / `Parola123`.

## API tipleri ve istemci

- Tek doğruluk kaynağı `openapi.yaml`'dır. Tipler elle yazılmaz; kontrat değişince
  `npm run api:types` çalıştırılır ve üretilen `src/api/schema.d.ts` aynı PR'da commit'lenir.
- `src/api/client.ts`: [openapi-fetch](https://openapi-ts.dev/openapi-fetch/) istemcisi. Yol, gövde
  ve yanıt tipleri kontrattan gelir; kontrata uymayan çağrı derlenmez.
- `src/api/errors.ts`: kontrattaki hata kodlarının (`Error.code`) Türkçe karşılıkları.

## Oturum (T2)

JWT sunucunun ayarladığı httpOnly `session` çerezinde durur; JavaScript ona erişemez. Uygulama
`localStorage`/`sessionStorage`'a oturum bilgisi yazmaz; açılışta `GET /auth/me` ile kim olduğunu
sorar. Kullanıcı bilgisi yalnız bellekte tutulur.

## Klasörler

```
src/
  api/          openapi-fetch istemcisi, üretilmiş tipler, hata mesajları
  auth/         AuthProvider (oturum durumu), useAuth
  components/   yerleşimler, yönlendirme korumaları, form bileşenleri
  pages/        ekranlar ve ekran testleri
  validation/   istemci tarafı form doğrulaması (sınırlar kontrattan)
  mocks/        MSW sahte API'si (handlers.ts) ve uydurma veri (db.ts)
  test/         test kurulumu
```

Yeni bir uç ekranı yazarken önce `src/mocks/handlers.ts`'ye kontrata uygun sahte yanıtı ekleyin;
backend hazır olunca `npm run dev` ile aynı ekran gerçek API'ye bağlanır.
