import { AdminPlaceholder } from '@/components/admin/admin-placeholder';
import { TubeLab } from '@/components/admin/tube-lab';

// Local-only design surface for the neon tube rig. Gated the same way /admin
// is: anywhere but `next dev` this renders the placeholder, so the route exists
// in the bundle but shows nothing on the deployed site.
export const metadata = { title: 'Tube lab', robots: { index: false, follow: false } };

export default function TubeLabPage() {
  if (process.env.NODE_ENV !== 'development') return <AdminPlaceholder />;
  return <TubeLab />;
}
