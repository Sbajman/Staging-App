import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <h1 className="page-title">Not found</h1>
      <p className="lead">This house or photo may have been removed. <Link href="/houses">Back to houses</Link></p>
    </main>
  );
}
