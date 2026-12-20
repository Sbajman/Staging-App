import Link from "next/link";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="site-header">
        <Link href="/" className="wordmark">Roomlight</Link>
        <nav aria-label="Main">
          <Link href="/houses">Houses</Link>
        </nav>
      </header>
      {children}
    </>
  );
}
