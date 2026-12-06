import { AdminPlaceholder } from '@/components/admin/admin-placeholder';
import { DialLab } from '@/components/admin/dial-lab';

// Local-only design surface for the arc dial (rotary tab / filter picker).
// Gated like the rest of /admin: anywhere but `next dev` it renders the
// placeholder.
export const metadata = { title: 'Dial lab', robots: { index: false, follow: false } };

export default function DialLabPage() {
  if (process.env.NODE_ENV !== 'development') return <AdminPlaceholder />;
  return <DialLab />;
}
