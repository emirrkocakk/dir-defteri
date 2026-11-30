import type { AiTool } from '../api/client'

/** Kontrattaki AiTool değerlerinin arayüz adları; form ve listelerde ortak. */
export const ARACLAR: ReadonlyArray<{ deger: AiTool; ad: string }> = [
  { deger: 'claude', ad: 'Claude' },
  { deger: 'chatgpt', ad: 'ChatGPT' },
  { deger: 'copilot', ad: 'GitHub Copilot' },
  { deger: 'gemini', ad: 'Gemini' },
  { deger: 'other', ad: 'Diğer' },
]

export function aracAdi(tool: AiTool, toolOther?: string): string {
  if (tool === 'other') return toolOther || 'Diğer'
  return ARACLAR.find((a) => a.deger === tool)?.ad ?? tool
}
