import { AdminPlaceholder } from '@/components/admin/admin-placeholder';
import { GlitchLab } from '@/components/admin/glitch-lab';

// Local-only design surface for the cyberpunk glitch page loaders. Gated the
// same way /admin is: anywhere but `next dev` this renders the placeholder, so
// the route exists in the bundle but shows nothing on the deployed site.
export const metadata = { title: 'Glitch lab', robots: { index: false, follow: false } };

export default function GlitchLabPage() {
  if (process.env.NODE_ENV !== 'development') return <AdminPlaceholder />;
  return <GlitchLab />;
}
