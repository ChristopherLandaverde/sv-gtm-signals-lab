import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SV GTM Thinking & Signals Lab — El Salvador B2B Playbook Canvas",
  description:
    "Storyflow-inspired GTM Engineering canvas: stress-test Salvadoran B2B offers and Clay signals across multiple playbooks using Nemotron-Personas-El-Salvador, DuckDB, and 4 live public APIs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Lora:ital,wght@0,400;0,500;0,600;1,400&family=Public+Sans:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
