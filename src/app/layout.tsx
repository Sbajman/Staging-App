import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Roomlight: virtual staging for listing photos", template: "%s · Roomlight" },
  description:
    "Furnish empty rooms, remove clutter, turn daytime exteriors into dusk and make vertical listing videos from your listing photos.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
