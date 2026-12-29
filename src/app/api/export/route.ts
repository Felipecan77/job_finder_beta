import { app } from '@/lib/server';

export function GET() {
  return new Response(JSON.stringify(app().exportAll(), null, 2), {
    headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="job-finder-data.json"' },
  });
}
