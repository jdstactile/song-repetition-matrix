import { SiteLink } from '@/components/site-link'
import { BackLink } from '@/components/back-link'
import { WorkReel } from '@/components/home/work-reel'
import { LeanText } from '@/components/lean-text'
import { CircleButton } from '@/components/circle-button'

// Full-screen work-preview reel: a rainbow-ordered filmstrip you can fling,
// scroll, and drag, filtered by kind of work from the bottom bar. Its own page
// (no page scroll) so vertical wheel only ever moves the carousel horizontally.
export default function PreviewPage() {
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-black text-white">
      <BackLink />
      {/* Cases sits opposite BackLink, on the same inset the disc uses so the
          two corners line up. Homepage nav link styling; on phones it's a
          CASES disc mirroring the BACK disc. */}
      <SiteLink
        href="/writings?tab=cases"
        className="fixed top-[calc(1.25rem+var(--sat))] right-[calc(1.25rem+var(--sar))] z-50 hidden md:inline font-sans text-sm text-white/90 transition-colors hover:text-[#2CA152]"
      >
        <LeanText text="Cases" />
      </SiteLink>
      <div className="fixed top-[calc(1.25rem+var(--sat))] right-[calc(1.25rem+var(--sar))] z-50 md:hidden">
        <CircleButton label="CASES" arcText="CASE STUDIES" href="/writings?tab=cases" labelColor="#FFFFFF" />
      </div>
      {/* The reel, with its Work dump / Websites / Mobile apps / SaaS tools /
          Brand filter pinned to the bottom of the screen. */}
      <WorkReel />
    </main>
  )
}
