import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <h1 className="page-title">House not found</h1>
      <p className="lead">It may have been removed. <Link href="/">Back to houses</Link></p>
    </main>
  );
}
