import { AdminPlaceholder } from '@/components/admin/admin-placeholder';
import { TypeLab } from '@/components/admin/type-lab';

// Local-only design surface for joyful text animations (the alternatives to
// text scramble). Gated the same way /admin is: anywhere but `next dev` this
// renders the placeholder, so the route exists in the bundle but shows nothing
// on the deployed site.
export const metadata = { title: 'Type lab', robots: { index: false, follow: false } };

export default function TypeLabPage() {
  if (process.env.NODE_ENV !== 'development') return <AdminPlaceholder />;
  return <TypeLab />;
}
