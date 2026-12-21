/* global __ENV */
import http from "k6/http";
import { check, group, sleep } from "k6";

/**
 * NFR-03 Performans Yük Testi (F4-05 / #39)
 * Varsayılan profil: 50 sanal kullanıcı, 5 dakika; hedef p95 <= 500 ms, hata oranı < %1.
 *
 * Kullanım:
 *   k6 run perf/load-test.js
 *   BASE_URL=https://staging.ornek/api VUS=50 DURATION=5m k6 run perf/load-test.js
 */
const BASE_URL = __ENV.BASE_URL || "http://localhost:3000/api";
const VUS = Number(__ENV.VUS || 50);
const DURATION = __ENV.DURATION || "5m";

// Bütün sanal kullanıcılar aynı hesapla girer. Giriş hız sınırı (T1) e-posta + IP başına
// eşzamanlı denemeleri de sayar: 50 kullanıcı aynı anda girerse sınır aşılır ve 429 döner.
// Bu yüzden kullanıcılar 30 sn'de kademeli eklenir, ardından DURATION boyunca 50'de sabit kalır.
export const options = {
  scenarios: {
    dir_defteri_load: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: VUS },
        { duration: DURATION, target: VUS },
      ],
      gracefulRampDown: "5s",
    },
  },
  // Her sanal kullanıcı bir kez girer ve oturum çerezini korur (k6 varsayılanı her turda siler).
  noCookiesReset: true,
  thresholds: {
    http_req_duration: ["p(95)<=500"],
    http_req_failed: ["rate<0.01"],
    // Uç bazında p95: hedef tutmazsa hangi adımın yavaş olduğu özette görünür.
    "http_req_duration{group:::1. Giriş}": ["p(95)<=500"],
    "http_req_duration{group:::2. Görev listesi}": ["p(95)<=500"],
    "http_req_duration{group:::3. YZ kaydı ekleme}": ["p(95)<=500"],
    "http_req_duration{group:::4. DIR puanlama}": ["p(95)<=500"],
    "http_req_duration{group:::5. Beyan özeti}": ["p(95)<=500"],
  },
};

const JSON_HEADERS = { "Content-Type": "application/json" };

export function setup() {
  const unique = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `k6.perf.${unique}@dir-defteri.example`;
  const password = "PerfTest123!";

  const regRes = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({ name: "Performans Test Lideri", email, password }),
    { headers: JSON_HEADERS }
  );
  check(regRes, { "setup register 201": (r) => r.status === 201 });

  const loginRes = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password }),
    { headers: JSON_HEADERS }
  );
  check(loginRes, { "setup login 200": (r) => r.status === 200 });

  const teamRes = http.post(
    `${BASE_URL}/teams`,
    JSON.stringify({
      name: `Perf Ekip ${unique}`,
      course: "Yazılım Kalite Standartları",
      term: "2026 Güz",
    }),
    { headers: JSON_HEADERS }
  );
  check(teamRes, { "setup team 201": (r) => r.status === 201 });
  const team = teamRes.json();

  const phaseRes = http.post(
    `${BASE_URL}/teams/${team.id}/phases`,
    JSON.stringify({
      number: 4,
      name: "Performans Testi",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    }),
    { headers: JSON_HEADERS }
  );
  check(phaseRes, { "setup phase 201": (r) => r.status === 201 });
  const phase = phaseRes.json();

  const leadId = team.members[0].userId;
  const taskRes = http.post(
    `${BASE_URL}/teams/${team.id}/tasks`,
    JSON.stringify({
      phaseId: phase.id,
      title: "Yük testi görevi",
      assigneeIds: [leadId],
      highRisk: false,
    }),
    { headers: JSON_HEADERS }
  );
  check(taskRes, { "setup task 201": (r) => r.status === 201 });
  const task = taskRes.json();

  return {
    email,
    password,
    teamId: team.id,
    phaseId: phase.id,
    taskId: task.id,
  };
}

let loggedIn = false;

export default function (data) {
  if (!loggedIn) {
    group("1. Giriş", () => {
      const res = http.post(
        `${BASE_URL}/auth/login`,
        JSON.stringify({ email: data.email, password: data.password }),
        { headers: JSON_HEADERS }
      );
      const ok = check(res, { "login 200": (r) => r.status === 200 });
      if (ok) loggedIn = true;
    });
  }

  group("2. Görev listesi", () => {
    const res = http.get(
      `${BASE_URL}/teams/${data.teamId}/tasks?phaseId=${data.phaseId}`
    );
    check(res, { "tasks 200": (r) => r.status === 200 });
  });

  let recordId = null;

  group("3. YZ kaydı ekleme", () => {
    const res = http.post(
      `${BASE_URL}/tasks/${data.taskId}/ai-records`,
      JSON.stringify({
        tool: "claude",
        purpose: "Yük testi YZ kaydı",
        prompt: "Örnek birim testi üret.",
        outputSummary: "Test taslağı üretildi.",
        humanIntervention: "Sınır değerleri kontrol edildi.",
        verificationEvidence: "Vitest ile doğrulandı.",
      }),
      { headers: JSON_HEADERS }
    );
    const ok = check(res, { "create record 201": (r) => r.status === 201 });
    if (ok) recordId = res.json("id");
  });

  if (recordId) {
    group("4. DIR puanlama", () => {
      const res = http.put(
        `${BASE_URL}/ai-records/${recordId}/score`,
        JSON.stringify({
          d: 4,
          i: 4,
          r: 4,
          dReason: "Kapsam net.",
          iReason: "Düzenlendi.",
          rReason: "Test edildi.",
        }),
        { headers: JSON_HEADERS }
      );
      check(res, { "score 200": (r) => r.status === 200 });
    });
  }

  group("5. Beyan özeti", () => {
    const res = http.get(
      `${BASE_URL}/teams/${data.teamId}/declaration/summary?phaseId=${data.phaseId}`
    );
    check(res, { "declaration summary 200": (r) => r.status === 200 });
  });

  sleep(1);
}
