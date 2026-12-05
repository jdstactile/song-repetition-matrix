// Dev-only writer for content/work-kinds.json, used by the /admin/work gallery.
// One item per request, read-modify-write, so two quick toggles on different
// cards can't overwrite each other's change.
import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { LOCAL_WORK } from '@/lib/work/local';
import { workKey } from '@/lib/work/order';
import { WORK_KIND_KEYS, isWorkKind, type WorkKindsMap } from '@/lib/work/kinds';

export const runtime = 'nodejs';

const DEV = process.env.NODE_ENV === 'development';
const FILE = path.join(process.cwd(), 'content', 'work-kinds.json');
const KNOWN = new Set(LOCAL_WORK.map((w) => workKey(w.src)));

export async function PUT(req: Request) {
  if (!DEV) return NextResponse.json({ error: 'dev only' }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { file?: unknown; kinds?: unknown } | null;
  const file = body?.file;
  const kinds = body?.kinds;
  if (typeof file !== 'string' || !KNOWN.has(file)) {
    return NextResponse.json({ error: 'unknown work item' }, { status: 400 });
  }
  if (!Array.isArray(kinds) || !kinds.every(isWorkKind)) {
    return NextResponse.json({ error: 'invalid kinds' }, { status: 422 });
  }

  const map = JSON.parse(await fs.readFile(FILE, 'utf8')) as WorkKindsMap;
  // Store kinds in display order, de-duped, so diffs of the JSON stay clean.
  map[file] = WORK_KIND_KEYS.filter((k) => kinds.includes(k));
  await fs.writeFile(FILE, JSON.stringify(map, null, 2) + '\n', 'utf8');
  return NextResponse.json({ ok: true, kinds: map[file] });
}
