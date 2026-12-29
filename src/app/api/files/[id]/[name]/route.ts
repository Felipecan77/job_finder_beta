import { currentApproval } from '@/lib/application';
import { letterBlocks, resumeBlocks, toDocx, toPdf } from '@/lib/files';
import { app } from '@/lib/server';

const TYPES = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

/** Files exist only for an approval that still matches, and are built from the approved copy. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params;
  const m = /^(resume|letter)\.(pdf|docx)$/.exec(name);
  const approval = m && currentApproval(app(), Number(id) || 0);
  if (!m || !approval) return new Response('Not found', { status: 404 });
  const r = approval.snapshot;
  const title = `${r.contact.name} - ${m[1] === 'resume' ? 'Resume' : 'Cover letter'}`;
  const blocks = m[1] === 'resume' ? resumeBlocks(r) : letterBlocks(r);
  const body = await (m[2] === 'pdf' ? toPdf : toDocx)(blocks, title);
  const filename = `${title.normalize('NFD').replace(/[^\w .-]/g, '')} - ${r.destination.employer.normalize('NFD').replace(/[^\w .-]/g, '')}.${m[2]}`;
  return new Response(new Uint8Array(body), { headers: { 'content-type': TYPES[m[2] as 'pdf' | 'docx'], 'content-disposition': `attachment; filename="${filename}"` } });
}
