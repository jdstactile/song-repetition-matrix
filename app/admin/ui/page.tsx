import { AdminPlaceholder } from '@/components/admin/admin-placeholder';
import { ComponentLab } from '@/components/labs/component-lab';

// Local-only reference for the JdS System component library. Gated like the
// other /admin routes: anywhere but `next dev` it renders the placeholder.
export const metadata = { title: 'Component lab', robots: { index: false, follow: false } };

export default function ComponentLabPage() {
  if (process.env.NODE_ENV !== 'development') return <AdminPlaceholder />;
  return <ComponentLab />;
}
