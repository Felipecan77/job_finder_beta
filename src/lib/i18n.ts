import en from '../../messages/en.json';

export type MessageKey = keyof typeof en;

/** All interface text lives in messages/, so another language is a new file and not a rewrite. */
export function t(key: MessageKey, vars: Record<string, string | number> = {}): string {
  return en[key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}
