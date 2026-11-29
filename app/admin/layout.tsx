import './labs.css';

// Every /admin route (the content editor, stamp lab, component lab) is a
// dev-only internal surface. The JdS System stylesheet is loaded here rather
// than in app/globals.css so it never ships to the public pages.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
