import { existsSync, readFileSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir } from './paths';

const file = () => join(dataDir(), 'anthropic-key');

/** Kept in the private data folder, readable only by this user. Never sent to the browser. */
export function apiKey(): string | null {
  if (existsSync(file())) return readFileSync(file(), 'utf8').trim() || null;
  return process.env.ANTHROPIC_API_KEY || null;
}
export function saveKey(key: string): boolean {
  const k = key.trim();
  if (!/^sk-ant-[\w-]{20,300}$/.test(k)) return false;
  writeFileSync(file(), k, { mode: 0o600 });
  chmodSync(file(), 0o600);
  return true;
}
export const removeKey = () => rmSync(file(), { force: true });
