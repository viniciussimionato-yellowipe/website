/**
 * Visitas vindas de assistentes de IA (ChatGPT, Perplexity, Claude, Gemini, Copilot…).
 * O GA4 junta-as ao tráfego de referência; aqui ganham um nome próprio para medir se
 * a empresa está a ser recomendada (docs/06-tracking.md, "Visitas vindas de IAs").
 * Só se guarda o nome da plataforma, nunca o URL completo de origem.
 */
export const AI_PLATFORMS = {
  chatgpt: ['chatgpt.com', 'chat.openai.com'],
  perplexity: ['perplexity.ai'],
  claude: ['claude.ai'],
  gemini: ['gemini.google.com', 'bard.google.com'],
  copilot: ['copilot.microsoft.com', 'copilot.cloud.microsoft'],
  deepseek: ['chat.deepseek.com'],
  meta_ai: ['meta.ai'],
  grok: ['grok.com'],
  mistral: ['chat.mistral.ai'],
  you: ['you.com'],
} as const satisfies Record<string, readonly string[]>;

export type AiPlatform = keyof typeof AI_PLATFORMS;

function hostOf(value: string): string | undefined {
  const v = value.trim().toLowerCase();
  if (!v) return undefined;
  try {
    return new URL(v.includes('://') ? v : `https://${v}`).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

function platformForHost(host: string | undefined): AiPlatform | undefined {
  if (!host) return undefined;
  for (const [platform, domains] of Object.entries(AI_PLATFORMS)) {
    if (domains.some((d) => host === d || host.endsWith(`.${d}`))) return platform as AiPlatform;
  }
  return undefined;
}

/**
 * Plataforma de IA que trouxe a visita: primeiro pelo referrer, depois pelo
 * `utm_source` (o ChatGPT acrescenta `utm_source=chatgpt.com` aos links que cita).
 */
export function aiPlatform(referrer?: string, utmSource?: string): AiPlatform | undefined {
  return (
    platformForHost(referrer ? hostOf(referrer) : undefined) ??
    platformForHost(utmSource ? hostOf(utmSource) : undefined)
  );
}
