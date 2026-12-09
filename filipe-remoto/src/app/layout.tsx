import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lume — Filipe Remoto · Entrar",
  description:
    "Um código pessoal, um link pessoal — telemóvel, PC e tablet ligados. Portais separados de Cliente e Administrador, com login e recuperação de palavra-passe.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-PT">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="lume-bg min-h-screen antialiased">{children}</body>
    </html>
  );
}
