import { AdminPlaceholder } from '@/components/admin/admin-placeholder';
import { SwingLab } from '@/components/admin/swing-lab';

// Local-only design surface for the LCD swinger page loaders. Gated the same
// way /admin is: anywhere but `next dev` this renders the placeholder, so the
// route exists in the bundle but shows nothing on the deployed site.
export const metadata = { title: 'Swing lab', robots: { index: false, follow: false } };

export default function SwingLabPage() {
  if (process.env.NODE_ENV !== 'development') return <AdminPlaceholder />;
  return <SwingLab />;
}
