import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Roomlight", template: "%s · Roomlight" },
  description: "Upload and sort listing photos, ready for virtual staging.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="wordmark">Roomlight</Link>
          <nav aria-label="Main">
            <Link href="/">Houses</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
