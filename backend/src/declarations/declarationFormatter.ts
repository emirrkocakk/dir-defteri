import { redactSecrets } from "../security/secrets.js";
import type { TeamRole } from "../teams/teamService.js";

export type AiTool = "claude" | "chatgpt" | "copilot" | "gemini" | "other";
export type RecordStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "changes_requested";

export interface DeclarationSummary {
  approved: number;
  pending: number;
  unreviewedIncluded: number;
  noAiTasks: number;
}

export interface DeclarationMember {
  userId: string;
  name: string;
  role: TeamRole;
}

export interface DeclarationScore {
  d: number;
  i: number;
  r: number;
  dReason: string;
  iReason: string;
  rReason: string;
  dirPercent: number;
  vetoed: boolean;
}

export interface DeclarationRecord {
  id: string;
  taskId: string;
  ownerId: string;
  ownerName: string;
  tool: AiTool;
  toolOther?: string | null;
  purpose: string;
  prompt: string;
  outputSummary: string;
  humanIntervention: string;
  verificationEvidence: string;
  status: RecordStatus;
  warnings: readonly string[];
  score: DeclarationScore | null;
  createdAt?: string | Date;
}

export interface DeclarationTask {
  id: string;
  title: string;
  highRisk: boolean;
  noAiUsed: boolean;
  records: DeclarationRecord[];
  createdAt?: string | Date;
}

export interface PhaseDeclarationData {
  team: {
    id: string;
    name: string;
    course: string;
    term: string;
  };
  phase: {
    id: string;
    number: number;
    name: string;
    startDate: string;
    endDate: string;
  };
  members: DeclarationMember[];
  tasks: DeclarationTask[];
}

export interface IncludedRecord {
  record: DeclarationRecord;
  unreviewed: boolean;
}

export interface ClassifiedPhaseData {
  summary: DeclarationSummary;
  includedByTask: Map<string, IncludedRecord[]>;
}

export interface MarkdownExportResult {
  markdown: string;
  summary: DeclarationSummary;
  filename: string;
}

const TOOL_LABELS: Record<AiTool, string> = {
  claude: "Claude (Anthropic)",
  chatgpt: "ChatGPT (OpenAI)",
  copilot: "GitHub Copilot",
  gemini: "Gemini (Google)",
  other: "Diğer",
};

const ROLE_LABELS: Record<TeamRole, string> = {
  lead: "Lider",
  member: "Üye",
  evaluator: "Değerlendirici",
};

const ROLE_ORDER: Record<TeamRole, number> = {
  lead: 0,
  member: 1,
  evaluator: 2,
};

const MARKDOWN_SPECIAL = /([\\<>#*_`[\]~|])/g;

/**
 * Kullanıcı metnini bozmadan Markdown/HTML özel karakterlerini kaçışlar (T9).
 * Kod parçacıkları (`Array<string>`, `x<y`, `R < 4`) olduğu gibi korunur;
 * HTML etiketleri (`<script>`) ve başlık/biçim enjeksiyonu etkisizleştirilir.
 */
export function escapeMarkdown(value: string): string {
  return value.replace(MARKDOWN_SPECIAL, "\\$1");
}

function escapeLineStart(line: string): string {
  return line.replace(/^(\s*)([-+])(\s+)/, "$1\\$2$3");
}

/** Tek satırlık başlık/alan değerlerindeki gizli anahtarları maskeler ve kaçışlar. */
export function formatInlineText(value: string): string {
  const collapsed = redactSecrets(value).replace(/\r\n|\r|\n/g, " ").trim();
  return escapeMarkdown(collapsed);
}

/** Çok satırlı kullanıcı metnindeki gizli anahtarları maskeler, kaçışlar ve alıntı bloğuna (`> `) alır. */
export function formatBlockText(value: string, fallback = "Belirtilmedi"): string[] {
  const trimmed = redactSecrets(value).trim();
  if (!trimmed) {
    return [`> ${fallback}`];
  }
  return trimmed
    .split(/\r\n|\r|\n/)
    .map((line) => `> ${escapeLineStart(escapeMarkdown(line))}`);
}

function timestampKey(value?: string | Date): string {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString();
  return value;
}

function compareByCreatedAtThenId(
  a: { createdAt?: string | Date; id: string },
  b: { createdAt?: string | Date; id: string }
): number {
  const timeDiff = timestampKey(a.createdAt).localeCompare(
    timestampKey(b.createdAt)
  );
  if (timeDiff !== 0) return timeDiff;
  return a.id.localeCompare(b.id);
}

function sortMembers(members: DeclarationMember[]): DeclarationMember[] {
  return [...members].sort((a, b) => {
    const roleDiff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
    if (roleDiff !== 0) return roleDiff;
    const nameDiff = a.name.localeCompare(b.name, "tr");
    if (nameDiff !== 0) return nameDiff;
    return a.userId.localeCompare(b.userId);
  });
}

function bandLabel(dirPercent: number): string {
  if (dirPercent <= 10) return "Bant 1 (0–10) · Pasif devretme";
  if (dirPercent <= 35) return "Bant 2 (11–35) · Sınırlı katılım";
  if (dirPercent <= 60) return "Bant 3 (36–60) · Etkin ve dengeli";
  return "Bant 4 (61–100) · Üst düzey sorumluluk";
}

function toolDisplayName(tool: AiTool, toolOther?: string | null): string {
  if (tool === "other" && toolOther) {
    return formatInlineText(toolOther);
  }
  return TOOL_LABELS[tool];
}

function vetoReasons(warnings: readonly string[]): string[] {
  const reasons: string[] = [];
  if (warnings.includes("VETO_LOW_REVIEW")) {
    reasons.push("Yüksek riskli görevde R < 4 vetosu (VETO_LOW_REVIEW)");
  }
  if (warnings.includes("VETO_PRIVACY")) {
    reasons.push("Gizlilik vetosu, D = 1 (VETO_PRIVACY)");
  }
  return reasons;
}

function hasEligiblePeerReviewer(
  members: DeclarationMember[],
  ownerId: string
): boolean {
  return members.some(
    (member) => member.role !== "evaluator" && member.userId !== ownerId
  );
}

/**
 * FR-11, R-08 ve R-17 kurallarına göre fazdaki kayıtları sınıflandırır.
 * Görevler ve kayıtlar tekrarlanabilir sıra için `createdAt` + `id` ile sıralanır.
 */
export function classifyPhaseRecords(
  data: PhaseDeclarationData
): ClassifiedPhaseData {
  const summary: DeclarationSummary = {
    approved: 0,
    pending: 0,
    unreviewedIncluded: 0,
    noAiTasks: 0,
  };
  const includedByTask = new Map<string, IncludedRecord[]>();
  const sortedTasks = [...data.tasks].sort(compareByCreatedAtThenId);

  for (const task of sortedTasks) {
    if (task.noAiUsed) {
      summary.noAiTasks += 1;
      continue;
    }
    const sortedRecords = [...task.records].sort(compareByCreatedAtThenId);
    const included: IncludedRecord[] = [];
    for (const record of sortedRecords) {
      classifySingleRecord(record, data.members, summary, included);
    }
    includedByTask.set(task.id, included);
  }

  return { summary, includedByTask };
}

function classifySingleRecord(
  record: DeclarationRecord,
  members: DeclarationMember[],
  summary: DeclarationSummary,
  included: IncludedRecord[]
): void {
  if (record.status === "approved") {
    summary.approved += 1;
    included.push({ record, unreviewed: false });
    return;
  }
  const soleReviewerException =
    record.status === "pending_review" &&
    !hasEligiblePeerReviewer(members, record.ownerId);

  if (soleReviewerException) {
    summary.unreviewedIncluded += 1;
    included.push({ record, unreviewed: true });
    return;
  }
  summary.pending += 1;
}

function formatLabeledBlock(label: string, value: string): string[] {
  return [`**${label}:**`, ...formatBlockText(value), ""];
}

function formatScoreLines(record: DeclarationRecord): string[] {
  if (!record.score) {
    return ["#### Skor ve Bant", "- Puanlanmamış kayıt."];
  }
  const { d, i, r, dReason, iReason, rReason, dirPercent, vetoed } =
    record.score;
  const lines = [
    "#### D / I / R Gerekçeleri",
    "",
    ...formatLabeledBlock(`D (${d}/5)`, dReason),
    ...formatLabeledBlock(`I (${i}/5)`, iReason),
    ...formatLabeledBlock(`R (${r}/5)`, rReason),
    "#### Skor ve Bant",
    `- **DIR%:** ${dirPercent} · ${bandLabel(dirPercent)}`,
  ];

  if (vetoed) {
    const reasons = vetoReasons(record.warnings);
    const reasonText =
      reasons.length > 0 ? reasons.join("; ") : "Veto uygulandı (DIR% = 0)";
    lines.push(`- **Veto:** Evet — ${reasonText}`);
  }
  return lines;
}

function formatRecordSection(item: IncludedRecord, index: number): string[] {
  const { record, unreviewed } = item;
  const statusTag = unreviewed
    ? "onaysız (R-08: onaylayabilecek başka üye yok)"
    : "Onaylı";
  const toolName = toolDisplayName(record.tool, record.toolOther);

  return [
    `### Kayıt ${index + 1} — ${toolName} [${statusTag}]`,
    "",
    "#### Süreç Özeti",
    `- **Kayıt sahibi:** ${formatInlineText(record.ownerName)}`,
    `- **Kullanılan araç:** ${toolName}`,
    "",
    ...formatLabeledBlock("Amaç", record.purpose),
    ...formatLabeledBlock("Komut / Yönlendirme", record.prompt),
    ...formatLabeledBlock("Çıktı özeti", record.outputSummary),
    ...formatLabeledBlock("İnsan müdahalesi", record.humanIntervention),
    ...formatLabeledBlock("Doğrulama kanıtı", record.verificationEvidence),
    ...formatScoreLines(record),
    "",
  ];
}

function formatTaskSection(
  task: DeclarationTask,
  index: number,
  included: IncludedRecord[]
): string[] {
  const riskTag = task.highRisk ? " *(Yüksek riskli)*" : "";
  const lines = [
    `## İş / Görev ${index + 1} için DIR Beyanı — ${formatInlineText(task.title)}${riskTag}`,
    "",
  ];

  if (task.noAiUsed) {
    lines.push("Bu görevde YZ kullanılmamıştır. *(DIR sonucu: uygulanmaz)*", "");
    return lines;
  }

  if (included.length === 0) {
    lines.push("Bu görev için beyana dahil edilecek onaylı YZ kaydı yoktur.", "");
    return lines;
  }

  for (const [recordIndex, item] of included.entries()) {
    lines.push(...formatRecordSection(item, recordIndex));
  }
  return lines;
}

function collectUsedTools(includedByTask: Map<string, IncludedRecord[]>): string[] {
  const tools = new Set<string>();
  for (const items of includedByTask.values()) {
    for (const { record } of items) {
      tools.add(toolDisplayName(record.tool, record.toolOther));
    }
  }
  return [...tools].sort((a, b) => a.localeCompare(b, "tr"));
}

function formatSummaryBlock(summary: DeclarationSummary): string[] {
  const lines = [
    "## Beyan Özeti",
    `- **Onaylı kayıt:** ${summary.approved}`,
    `- **Onaysız (R-08 istisnası) kayıt:** ${summary.unreviewedIncluded}`,
    `- **Beyana girmeyen bekleyen kayıt:** ${summary.pending}`,
    `- **YZ kullanılmayan görev:** ${summary.noAiTasks}`,
  ];
  if (summary.pending > 0) {
    lines.push(
      "",
      `> **Uyarı:** Bu fazda henüz onaylanmadığı için beyana dahil edilmeyen ${summary.pending} bekleyen kayıt vardır.`
    );
  }
  lines.push("");
  return lines;
}

/**
 * DIR V2 şablonuna uygun Markdown beyan belgesi üretir (UC-06, FR-11, R-20, T9).
 */
export function renderMarkdownDeclaration(
  data: PhaseDeclarationData
): MarkdownExportResult {
  const { summary, includedByTask } = classifyPhaseRecords(data);
  const usedTools = collectUsedTools(includedByTask);
  const sortedMembers = sortMembers(data.members);
  const sortedTasks = [...data.tasks].sort(compareByCreatedAtThenId);
  const memberLines = sortedMembers.map(
    (m) => `- ${formatInlineText(m.name)} (${ROLE_LABELS[m.role]})`
  );

  const lines: string[] = [
    "# DIR (Yapay Zeka) Kullanım Beyanı",
    "",
    `- **Ekip:** ${formatInlineText(data.team.name)}`,
    `- **Ders / Dönem:** ${formatInlineText(data.team.course)} · ${formatInlineText(data.team.term)}`,
    `- **Faz:** Faz ${data.phase.number} — ${formatInlineText(data.phase.name)} (${data.phase.startDate} – ${data.phase.endDate})`,
    "",
    "## Ekip Üyeleri",
    ...memberLines,
    "",
    ...formatSummaryBlock(summary),
  ];

  for (const [index, task] of sortedTasks.entries()) {
    const included = includedByTask.get(task.id) ?? [];
    lines.push(...formatTaskSection(task, index, included));
  }

  lines.push("## Kullanılan YZ Araçları (Kaynakça)", "");
  if (usedTools.length === 0) {
    lines.push("- Bu fazda beyana dahil edilmiş YZ aracı bulunmamaktadır.");
  } else {
    for (const tool of usedTools) {
      lines.push(`- ${tool}`);
    }
  }

  lines.push(
    "",
    "## Öğrenme Soruları",
    "",
    "- Bu fazda YZ araçlarının katkısı hangi noktalarda insan doğrulaması gerektirdi?",
    "- Yüksek riskli görevlerde doğrulama kanıtları nasıl güçlendirildi?",
    "",
    "## Taahhütname",
    "",
    "Yukarıda beyan edilen yapay zeka kullanımlarının doğruluğunu ve üretilen tüm çıktıların ekip tarafından incelenip doğrulandığını taahhüt ederiz.",
    ""
  );

  return {
    markdown: lines.join("\n"),
    summary,
    filename: `dir-beyani-faz-${data.phase.number}.md`,
  };
}
