/** Remove characters that can hide text from a person, and flatten whitespace. */
export function visible(s: string): string {
  return s
    .replace(/\p{Cf}/gu, '')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, ' ')
    .replace(/[ \t\u00A0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** One short line of plain text. Used for every field that comes out of a listing. */
export function field(s: unknown, max = 300): string {
  if (typeof s !== 'string') return '';
  const t = visible(s).replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[link]').replace(/\s+/g, ' ');
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘',
  rdquo: '”', ldquo: '“', hellip: '…', bull: '•', middot: '·', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ntilde: 'ñ',
};
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (whole, body: string) => {
    if (body[0] === '#') {
      const code = body[1]?.toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[body.toLowerCase()] ?? whole;
  });
}

/** Listing HTML becomes plain text and is never rendered as HTML. */
export function htmlToText(html: string): string {
  return visible(
    decodeEntities(
      html
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, '')
        .replace(/<li\b[^>]*>/gi, '\n- ')
        .replace(/<br\b[^>]*>|<\/(p|div|h[1-6]|ul|ol|tr|section)\s*>/gi, '\n')
        .replace(/<[^>]*>/g, ''),
    ),
  );
}

export const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
