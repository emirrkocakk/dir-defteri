import { defineConfig, devices } from "@playwright/test";

// F4-07 (#41): uçtan uca testler çalışan uygulamaya karşı koşar; uygulamayı kendisi başlatmaz.
// Yerelde: `docker compose up -d --build` → http://localhost:3000 (varsayılan).
// Başka adres (ör. staging): E2E_BASE_URL=https://dir-defteri-staging.onrender.com npm run test:smoke
// Her test kendi uydurma kullanıcısını ve ekibini oluşturur; tohum verisine ya da sıraya bağlı değildir.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ci = !!process.env.CI;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers: ci ? 2 : undefined,
  // PDF ve ücretsiz plandaki staging'in uyanması uzun sürebilir (T10: 30 sn sınır).
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: ci ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
    // Başarısız testin adım adım izi (CI'da artefakt olarak yüklenir).
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
