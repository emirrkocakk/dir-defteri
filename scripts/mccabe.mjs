#!/usr/bin/env node
/**
 * F4-04 (NFR-05): Modül bazında McCabe (siklomatik karmaşıklık) tablosu.
 *
 * ESLint'in `complexity` kuralı eşik 0 ile çalıştırılır; kural böylece her fonksiyon için
 * "... has a complexity of N" raporlar. Bu raporlar modül (klasör) bazında toplanıp
 * Markdown tablo olarak yazdırılır. Her dosya kendi ESLint yapılandırmasıyla okunur
 * (backend: kök eslint.config.mjs, frontend: frontend/eslint.config.js).
 *
 * Kullanım:
 *   npm run mccabe              # Markdown tablolar
 *   npm run mccabe -- --top 10  # en karmaşık 10 fonksiyon (varsayılan 5)
 *   npm run mccabe -- --json    # ham ölçümler (JSON)
 */
import { ESLint } from "eslint";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/** NFR-05: fonksiyon başına V(G) üst sınırı. */
const LIMIT = 10;
const PATTERNS = ["backend/src/**/*.ts", "frontend/src/**/*.{ts,tsx}"];
/** Ölçüm üretim kodu içindir: testler, test altyapısı (MSW mock'ları) ve tip bildirimleri dışarıda. */
const EXCLUDED = [
  /\.test\.tsx?$/,
  /\/src\/test\//,
  /\/src\/mocks\//,
  /\.d\.ts$/,
];
const COMPLEXITY = /complexity of (\d+)/;
/**
 * ESLint sınıf alanı ilklendiricilerini (`readonly x = 1`) ayrı kod yolu sayar ve V(G)=1 raporlar.
 * Bunlar fonksiyon değildir; sayılırsa fonksiyon sayısı şişer ve ortalama yapay olarak düşer.
 */
const NOT_A_FUNCTION = new Set(["Class field initializer"]);

function parseArgs(argv) {
  const json = argv.includes("--json");
  const topIndex = argv.indexOf("--top");
  const top = topIndex === -1 ? 5 : Number(argv[topIndex + 1]);
  if (!Number.isInteger(top) || top < 1) {
    throw new Error("--top pozitif bir tam sayı olmalı.");
  }
  return { json, top };
}

function toRelative(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

/** "backend/src/teams/inviteService.ts" → "backend/src/teams"; kök dosyalar → "backend/src". */
function moduleOf(file) {
  return path.posix.dirname(file);
}

/** "Async function 'acceptInvite' has a complexity of 7. ..." → "Async function 'acceptInvite'". */
function functionLabel(message) {
  return message.split(" has a complexity")[0];
}

function toMeasurement(file, message) {
  const match = COMPLEXITY.exec(message.message);
  if (!match) {
    throw new Error(
      `Beklenmeyen ESLint mesajı (${file}:${message.line}): ${message.message}`
    );
  }
  return {
    module: moduleOf(file),
    file,
    line: message.line,
    name: functionLabel(message.message),
    complexity: Number(match[1]),
  };
}

async function measure() {
  const eslint = new ESLint({
    cwd: ROOT,
    // Koddaki eslint-disable yorumları ölçümü gizlemesin.
    allowInlineConfig: false,
    overrideConfig: { rules: { complexity: ["warn", 0] } },
    ruleFilter: ({ ruleId }) => ruleId === "complexity",
  });
  const results = await eslint.lintFiles(PATTERNS);
  const measurements = [];
  for (const result of results) {
    const file = toRelative(result.filePath);
    if (EXCLUDED.some((pattern) => pattern.test(file))) continue;
    const fatal = result.messages.find((m) => m.fatal);
    if (fatal) throw new Error(`${file} okunamadı: ${fatal.message}`);
    for (const message of result.messages) {
      const measurement = toMeasurement(file, message);
      if (!NOT_A_FUNCTION.has(measurement.name)) measurements.push(measurement);
    }
  }
  return measurements;
}

function byComplexityDesc(a, b) {
  return (
    b.complexity - a.complexity ||
    a.file.localeCompare(b.file) ||
    a.line - b.line
  );
}

function summarize(name, items) {
  const total = items.reduce((sum, m) => sum + m.complexity, 0);
  const worst = [...items].sort(byComplexityDesc)[0];
  return {
    module: name,
    count: items.length,
    average: total / items.length,
    max: worst.complexity,
    worst: `${worst.name} (${path.posix.basename(worst.file)}:${worst.line})`,
    overLimit: items.filter((m) => m.complexity > LIMIT).length,
  };
}

function groupBy(items, key) {
  const groups = new Map();
  for (const item of items) {
    const value = key(item);
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(item);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/** Türkçe ondalık gösterim: 2.5 → "2,50". */
function decimal(value) {
  return value.toFixed(2).replace(".", ",");
}

function summaryRow(s, bold = false) {
  const b = (text) => (bold ? `**${text}**` : text);
  const over = s.overLimit === 0 ? "Hayır" : `Evet (${s.overLimit})`;
  return `| ${b(s.module)} | ${s.count} | ${decimal(s.average)} | ${s.max} | ${s.worst} | ${over} |`;
}

function moduleTable(measurements) {
  const lines = [
    `| Modül | Fonksiyon sayısı | Ortalama V(G) | En yüksek V(G) | En karmaşık fonksiyon | V(G) > ${LIMIT} var mı |`,
    "| --- | ---: | ---: | ---: | --- | --- |",
  ];
  const packages = groupBy(measurements, (m) => m.file.split("/")[0]);
  for (const [pkg, pkgItems] of packages) {
    for (const [mod, items] of groupBy(pkgItems, (m) => m.module)) {
      lines.push(summaryRow(summarize(mod, items)));
    }
    lines.push(summaryRow(summarize(`${pkg} toplam`, pkgItems), true));
  }
  lines.push(summaryRow(summarize("Genel toplam", measurements), true));
  return lines.join("\n");
}

function topTable(measurements, top) {
  const lines = [
    "| Sıra | Fonksiyon | Konum | V(G) |",
    "| ---: | --- | --- | ---: |",
  ];
  [...measurements]
    .sort(byComplexityDesc)
    .slice(0, top)
    .forEach((m, i) =>
      lines.push(
        `| ${i + 1} | ${m.name} | \`${m.file}:${m.line}\` | ${m.complexity} |`
      )
    );
  return lines.join("\n");
}

async function main() {
  const { json, top } = parseArgs(process.argv.slice(2));
  const measurements = await measure();
  if (measurements.length === 0)
    throw new Error("Hiç fonksiyon ölçülemedi; desenleri kontrol edin.");
  if (json) {
    console.log(JSON.stringify(measurements.sort(byComplexityDesc), null, 2));
    return;
  }
  console.log(`## Modül bazında McCabe (eşik V(G) ≤ ${LIMIT})\n`);
  console.log(moduleTable(measurements));
  console.log(`\n## En karmaşık ${top} fonksiyon\n`);
  console.log(topTable(measurements, top));
}

main().catch((error) => {
  console.error(`McCabe ölçümü başarısız: ${error.message}`);
  process.exitCode = 1;
});
