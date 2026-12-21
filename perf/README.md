# Performans ve Güvenlik Test Komutları (F4-05, #39)

## 1. k6 Yük Testi (NFR-03)

Hedef: 50 sanal kullanıcı, 5 dakika (önce 30 sn kademeli artış); API yanıt süresi `p95 <= 500 ms`, hata oranı `< %1`.
Özette toplam p95'in yanında her adımın p95'i de görünür. Sonuçlar: `docs/test/performans-guvenlik.md`.

```sh
# Yerel Docker Compose üzerinde
docker compose up -d
k6 run perf/load-test.js

# Docker ile k6 çalıştırma (yerelde k6 kurulu değilse)
# (Windows/macOS Docker Desktop: --network host yerine BASE_URL=http://host.docker.internal:3000/api)
docker run --rm -i --network host -v "$PWD/perf:/perf" grafana/k6 run /perf/load-test.js

# Staging ortamında
# Ücretsiz planı zorlamamak için hafif profil
BASE_URL=https://dir-defteri-staging.onrender.com/api VUS=10 DURATION=1m k6 run perf/load-test.js
```

## 2. Lighthouse (NFR-03, NFR-08)

Hedef: Sayfa ilk yüklemesi `<= 2 sn`, yüksek erişilebilirlik puanı.

```sh
npx lighthouse http://localhost:3000/giris --output=html --output=json --output-path=./lighthouse-report --chrome-flags="--headless"
```

## 3. OWASP ZAP Baseline Taraması (NFR-01, `docs/guvenlik.md`)

```sh
docker run --rm -t -v "$PWD/docs/test:/zap/wrk:rw" ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t http://host.docker.internal:3000 -r zap-baseline.html -I
```

Staging için hedef `https://dir-defteri-staging.onrender.com`. Sonuçlar ve bulgulara verilen kararlar `docs/test/performans-guvenlik.md` belgesinde; HTML raporlar `docs/test/raporlar/` altında.
