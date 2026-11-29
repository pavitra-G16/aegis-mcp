import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AegisMCP — Autonomous AI Agent & MCP Governance Platform",
  description:
    "Production-grade AI Agent loop with Human-in-the-Loop approvals, independent QA gates, persistent scheduled jobs, and live MCP server tooling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased selection:bg-sky-500/30 selection:text-sky-200">
        {children}
      </body>
    </html>
  );
}
