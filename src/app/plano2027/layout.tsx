import type { Metadata } from 'next';
import { Archivo, Newsreader } from 'next/font/google';
import '../globals.css';

/**
 * Plano de negócio 2027 em slides (/plano2027), fora do [locale] — por isso
 * desenha <html>/<body> como /ppt_geraldo (não existe src/app/layout.tsx).
 * Página pessoal: noindex, sem link no site, e a page exige sessão do /adm.
 */
const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-sans',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Plano 2027',
  robots: { index: false, follow: false },
};

export default function Plano2027Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="dark">
      <body
        className={`${archivo.variable} ${newsreader.variable} bg-background font-sans text-foreground antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
