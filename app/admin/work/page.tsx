import { promises as fs } from 'node:fs';
import path from 'node:path';
import { AdminPlaceholder } from '@/components/admin/admin-placeholder';
import { WorkLab } from '@/components/admin/work-lab';
import { LOCAL_WORK } from '@/lib/work/local';
import { orderWork, workKey } from '@/lib/work/order';
import { kindsFor, type WorkKindsMap } from '@/lib/work/kinds';

export const metadata = { title: 'Work', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// Every Work item, in Preview order, for tagging by kind. Dev-only like the
// rest of /admin. Reads the JSON from disk on each request so a reload always
// shows what the gallery last saved.
export default async function WorkLabPage() {
  if (process.env.NODE_ENV !== 'development') return <AdminPlaceholder />;
  const map = JSON.parse(
    await fs.readFile(path.join(process.cwd(), 'content', 'work-kinds.json'), 'utf8'),
  ) as WorkKindsMap;
  const items = orderWork(LOCAL_WORK).map((w) => ({
    file: workKey(w.src),
    src: w.src,
    caption: w.caption,
    kinds: kindsFor(w.src, map),
  }));
  return <WorkLab items={items} />;
}
