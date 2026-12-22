import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { aiPlatform } from '@/lib/analytics/ai-referrer';
import { organizationLd } from '@/lib/seo/jsonld';

describe('aiPlatform', () => {
  it('reconhece assistentes pelo referrer', () => {
    assert.equal(aiPlatform('https://chatgpt.com/'), 'chatgpt');
    assert.equal(aiPlatform('https://chat.openai.com/c/abc'), 'chatgpt');
    assert.equal(aiPlatform('https://www.perplexity.ai/search?q=x'), 'perplexity');
    assert.equal(aiPlatform('https://claude.ai/'), 'claude');
    assert.equal(aiPlatform('https://gemini.google.com/app'), 'gemini');
    assert.equal(aiPlatform('https://copilot.microsoft.com/'), 'copilot');
  });

  it('usa o utm_source quando o referrer não diz nada', () => {
    assert.equal(aiPlatform(undefined, 'chatgpt.com'), 'chatgpt');
    assert.equal(aiPlatform('', 'perplexity.ai'), 'perplexity');
  });

  it('não confunde outros sites', () => {
    assert.equal(aiPlatform('https://www.google.com/'), undefined);
    assert.equal(aiPlatform('https://notclaude.ai/'), undefined);
    assert.equal(aiPlatform('https://claude.ai.example.com/'), undefined);
    assert.equal(aiPlatform('https://www.linkedin.com/', 'newsletter'), undefined);
    assert.equal(aiPlatform('não é url'), undefined);
  });
});

describe('organizationLd', () => {
  it('não publica valores pendentes e lista o que a empresa faz', () => {
    const ld = organizationLd('pt');
    const json = JSON.stringify(ld);
    assert.ok(!json.includes('"['), 'nenhum valor pendente [ ] no JSON-LD');
    assert.equal(ld['@type'], 'Organization');
    assert.ok(Array.isArray(ld.knowsAbout) && (ld.knowsAbout as string[]).length > 0);
  });
});
