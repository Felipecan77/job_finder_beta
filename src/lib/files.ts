import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { t } from './i18n';
import type { Resolved } from './types';

type Block = { type: 'name' | 'headline' | 'contact' | 'heading' | 'role' | 'meta' | 'text' | 'bullet'; text: string };

/** One list of blocks feeds both formats, so Word and PDF always say the same thing. */
export function resumeBlocks(r: Resolved): Block[] {
  const out: Block[] = [{ type: 'name', text: r.contact.name }];
  const add = (type: Block['type'], text: string) => { if (text.trim()) out.push({ type, text }); };
  const section = (key: Parameters<typeof t>[0], fill: () => void) => { const at = out.length; fill(); if (out.length > at) out.splice(at, 0, { type: 'heading', text: t(key) }); };
  add('headline', r.resume.headline);
  add('contact', contactLine(r));
  section('file.summary', () => add('text', r.resume.summary));
  section('file.experience', () => r.resume.roles.forEach((role) => {
    add('role', [role.title, role.employer].filter(Boolean).join(', '));
    add('meta', [role.dates, role.location].filter(Boolean).join(' | '));
    role.bullets.forEach((b) => add('bullet', b));
  }));
  section('file.skills', () => add('text', r.resume.skills.join(', ')));
  section('file.background', () => r.resume.background.forEach((b) => add('bullet', b)));
  return out;
}
const contactLine = (r: Resolved) => [r.contact.location, r.contact.phone, r.contact.email, r.contact.link].filter(Boolean).join(' | ');

export function letterBlocks(r: Resolved): Block[] {
  const text = (s: string): Block => ({ type: 'text', text: s });
  return [
    { type: 'name', text: r.contact.name }, { type: 'contact', text: contactLine(r) },
    { type: 'role', text: t('file.regarding', { title: r.destination.title, employer: r.destination.employer }) },
    text(t('file.greeting')), ...r.letter.map(text), text(t('file.signoff')), text(r.contact.name),
  ];
}

export const letterText = (r: Resolved) => [t('file.greeting'), ...r.letter, t('file.signoff'), r.contact.name].join('\n\n');

const STYLE: Record<Block['type'], { size: number; bold?: boolean; before: number }> = {
  name: { size: 18, bold: true, before: 0 }, headline: { size: 12, before: 2 }, contact: { size: 9.5, before: 3 }, heading: { size: 12, bold: true, before: 13 },
  role: { size: 10.5, bold: true, before: 8 }, meta: { size: 9.5, before: 1 }, text: { size: 10.5, before: 6 }, bullet: { size: 10.5, before: 3 },
};
const font = (weight: string, file: string) => join(process.cwd(), 'node_modules', '@expo-google-fonts', 'noto-sans', weight, file);

export function toPdf(blocks: Block[], title: string): Promise<Buffer> {
  return new Promise((done, fail) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 54, info: { Title: title }, font: font('400Regular', 'NotoSans_400Regular.ttf') });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c)).on('end', () => done(Buffer.concat(chunks))).on('error', fail);
    doc.registerFont('regular', font('400Regular', 'NotoSans_400Regular.ttf')).registerFont('bold', font('700Bold', 'NotoSans_700Bold.ttf'));
    const width = doc.page.width - 108;
    for (const b of blocks) {
      const s = STYLE[b.type];
      doc.font(s.bold ? 'bold' : 'regular').fontSize(s.size);
      // Keep headings with the text that follows them.
      const need = b.type === 'heading' || b.type === 'role' ? 60 : s.size * 1.6;
      if (doc.y + s.before + need > doc.page.height - 54) doc.addPage(); else doc.y += s.before;
      if (b.type === 'bullet') {
        doc.text('•', 58, doc.y, { lineBreak: false, continued: false });
        doc.text(b.text, 70, doc.y, { width: width - 16, lineGap: 1 });
      } else doc.text(b.text, 54, doc.y, { width, lineGap: 1 });
    }
    doc.end();
  });
}

export function toDocx(blocks: Block[], title: string): Promise<Buffer> {
  const paragraph = (b: Block) => {
    const s = STYLE[b.type];
    return new Paragraph({
      children: [new TextRun({ text: b.text, bold: s.bold, size: Math.round(s.size * 2), color: '000000', font: 'Calibri' })],
      spacing: { before: s.before * 20 }, alignment: AlignmentType.LEFT, keepNext: b.type === 'heading' || b.type === 'role',
      ...(b.type === 'heading' ? { heading: HeadingLevel.HEADING_1 } : b.type === 'role' ? { heading: HeadingLevel.HEADING_2 } : {}),
      ...(b.type === 'bullet' ? { bullet: { level: 0 } } : {}),
    });
  };
  return Packer.toBuffer(new Document({
    title, creator: '', sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } }, children: blocks.map(paragraph) }],
  }));
}
