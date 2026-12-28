import type { Metadata } from "next";
import "./globals.css";\nimport "./publishing.css";

export const metadata: Metadata = {
  title: "AI Games — Create, Publish, Play",
  description:
    "A platform to create games with AI, publish your own games, and discover what to play.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
