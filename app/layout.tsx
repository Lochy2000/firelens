import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FireLens Guard",
  description:
    "See what your AWS logs leak, apply guardrails, export a FireLens config.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
