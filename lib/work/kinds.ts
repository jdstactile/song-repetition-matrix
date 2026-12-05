import type { WorkKind } from '@/lib/content/types'
import KINDS_FILE from '@/content/work-kinds.json'
import { workKey } from '@/lib/work/order'

// Every kind, in display order, with its label. Shared by the Preview reel's
// filter and the /admin/work gallery so the two can't drift apart.
// `label` names the group (filters); `one` names a single item's tag.
export const WORK_KINDS: { key: WorkKind; label: string; one: string }[] = [
  { key: 'website', label: 'Websites', one: 'Website' },
  { key: 'mobile', label: 'Mobile apps', one: 'Mobile app' },
  { key: 'saas', label: 'SaaS tools', one: 'SaaS tool' },
  { key: 'brand', label: 'Brand', one: 'Brand' },
]

export const WORK_KIND_KEYS = WORK_KINDS.map((k) => k.key)

export function isWorkKind(v: unknown): v is WorkKind {
  return typeof v === 'string' && (WORK_KIND_KEYS as string[]).includes(v)
}

export type WorkKindsMap = Record<string, WorkKind[]>

// content/work-kinds.json maps a work file name (see workKey) to its kinds. A
// file missing from the map is untagged and shows only under "Work dump".
export function kindsFor(src: string, map: WorkKindsMap = KINDS_FILE as WorkKindsMap): WorkKind[] {
  return (map[workKey(src)] ?? []).filter(isWorkKind)
}
