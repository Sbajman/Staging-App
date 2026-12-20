import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <header className="site-header">
        <Link href="/" className="wordmark">Roomlight</Link>
        <nav aria-label="Main">
          <Link href="/houses">Houses</Link>
        </nav>
      </header>
      <main className="page">
        <h1 className="page-title">Page not found</h1>
        <p className="lead">It may have been removed. <Link href="/houses">Back to houses</Link></p>
      </main>
    </>
  );
}
