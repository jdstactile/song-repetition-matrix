import { SiteLink } from '@/components/site-link';
import { LeanText } from '@/components/lean-text';
import { getPrevNext } from './cases';

const FG = '#EDEAE0';
const MUTED = 'rgba(237,234,224,0.4)';

// Previous / next case study, from the shared Cases order. Rendered at the
// bottom of each case study; shows only the arms that exist. FG sits on the
// link, not the title, so the title's green hover class can override it.
export function CaseNav({ slug }: { slug: string }) {
  const { prev, next } = getPrevNext(slug);
  if (!prev && !next) return null;

  return (
    <nav className="mx-auto flex w-full max-w-6xl items-start justify-between gap-8 border-t py-12 md:py-16" style={{ borderColor: 'rgba(237,234,224,0.1)' }}>
      {prev ? (
        <SiteLink href={`/work/${prev.slug}`} className="group max-w-[45%]" style={{ color: FG }}>
          <span className="font-mono uppercase tracking-widest text-[11px]" style={{ color: MUTED }}>
            ← Previous
          </span>
          <div className="mt-2 font-sans text-2xl md:text-3xl tracking-tight transition-colors group-hover:text-[#2CA152]">
            <LeanText text={prev.title} />
          </div>
        </SiteLink>
      ) : (
        <span />
      )}
      {next ? (
        <SiteLink href={`/work/${next.slug}`} className="group ml-auto max-w-[45%] text-right" style={{ color: FG }}>
          <span className="font-mono uppercase tracking-widest text-[11px]" style={{ color: MUTED }}>
            Next →
          </span>
          <div className="mt-2 font-sans text-2xl md:text-3xl tracking-tight transition-colors group-hover:text-[#2CA152]">
            <LeanText text={next.title} />
          </div>
        </SiteLink>
      ) : (
        <span />
      )}
    </nav>
  );
}
