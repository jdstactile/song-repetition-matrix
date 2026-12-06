import Link from 'next/link';
import { LOCAL_WRITINGS } from '@/lib/writings/local';
import { LabShell } from '@/components/labs/lab-shell';

const LABS = [
  { href: '/admin/work', title: 'Work', meta: 'Tag every piece for the Preview filter' },
  { href: '/admin/stamp-lab', title: 'Stamp lab', meta: 'Guestbook stamps + notebook' },
  { href: '/admin/ui', title: 'Component lab', meta: 'JdS System · every Base UI component' },
  { href: '/admin/dial-lab', title: 'Dial lab', meta: 'Rotary picker for tabs + filters' },
  { href: '/admin/glitch-lab', title: 'Glitch lab', meta: 'Glitch page loaders' },
  { href: '/admin/swing-lab', title: 'Swing lab', meta: 'LCD swinger silhouettes' },
  { href: '/admin/tube-lab', title: 'Tube lab', meta: 'Rigged neon tube' },
  { href: '/admin/type-lab', title: 'Type lab', meta: 'Joyful text animations' },
];

export function AdminIndex() {
  return (
    <LabShell>
      <header className="lab-stack-xxs">
        <h1 className="lab-title">Content editor</h1>
        <p className="lab-meta">Dev only · edits save to the repo</p>
      </header>

      <div className="lab-stack-xl" style={{ marginTop: 'var(--space-xl)' }}>
        <section className="lab-stack-s">
          <h2 className="lab-heading">Labs</h2>
          <div className="grid gap-[var(--space-xs)] sm:grid-cols-2">
            {LABS.map((lab) => (
              <Link key={lab.href} href={lab.href} className="lab-card">
                <span className="block">{lab.title}</span>
                <span className="lab-meta block">{lab.meta}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="lab-stack-s">
          <h2 className="lab-heading">Writings</h2>
          <div className="grid gap-[var(--space-xs)] sm:grid-cols-2">
            {LOCAL_WRITINGS.map((w) => (
              <Link key={w.slug} href={`/admin/edit/writings/${w.slug}`} className="lab-card">
                {w.title}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </LabShell>
  );
}
