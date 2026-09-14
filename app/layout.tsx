import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "S30 Technical Contest",
  description: "A production-ready sequential online contest platform."
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
