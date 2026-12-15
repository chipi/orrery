// Side-effect module: point every Anthropic call at the homelab LiteLLM gateway. Loads
// ~/.config/orrery/litellm.env (ANTHROPIC_API_KEY = the orrery-automation virtual key,
// ANTHROPIC_BASE_URL = the gateway), overriding whatever the shell or a repo .env set: the
// operator's rule (2026-12-15) is that all of orrery's Claude use runs on that budgeted,
// Langfuse-traced key, and a direct key in a .env would bypass both. The key allows only the
// aliases claude-auto-haiku / claude-auto-sonnet. A missing file is a no-op (CI, tests).
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

export const GATEWAY_ENV = join(homedir(), '.config', 'orrery', 'litellm.env');
export const GATEWAY_HAIKU = 'claude-auto-haiku';
export const GATEWAY_SONNET = 'claude-auto-sonnet';

if (existsSync(GATEWAY_ENV))
  Object.assign(process.env, parseEnv(readFileSync(GATEWAY_ENV, 'utf8')));

/** The Messages endpoint for code that calls it with fetch instead of the SDK. */
export function messagesUrl() {
  return `${(process.env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com').replace(/\/+$/, '')}/v1/messages`;
}
