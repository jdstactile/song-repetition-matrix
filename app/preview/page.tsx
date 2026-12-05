import { SiteLink } from '@/components/site-link'
import { BackLink } from '@/components/back-link'
import { WorkReel } from '@/components/home/work-reel'
import { ScrambleText } from '@/components/scramble-swap-text'

// Full-screen work-preview reel: a rainbow-ordered filmstrip you can fling,
// scroll, and drag, filtered by kind of work from the bottom bar. Its own page
// (no page scroll) so vertical wheel only ever moves the carousel horizontally.
export default function PreviewPage() {
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-black text-white">
      <BackLink />
      {/* Cases sits opposite BackLink, on the same inset the disc uses so the
          two corners line up. Homepage nav link styling. */}
      <SiteLink
        href="/writings?tab=cases"
        className="fixed top-[calc(1.25rem+var(--sat))] right-[calc(1.25rem+var(--sar))] z-50 font-sans text-sm text-white/90 transition-colors hover:text-[#2CA152]"
      >
        <ScrambleText label="Cases" />
      </SiteLink>
      {/* The reel, with its Work dump / Websites / Mobile apps / SaaS tools /
          Brand filter pinned to the bottom of the screen. */}
      <WorkReel />
    </main>
  )
}
