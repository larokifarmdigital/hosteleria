import type { Metadata, Viewport } from 'next';
import { Oswald, Urbanist } from 'next/font/google';
import './globals.css';
import { QueryProvider } from '@/lib/query/provider';
import { Toaster } from '@/lib/api/toast';

const urbanist = Urbanist({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-urbanist',
  display: 'swap'
});

// Solo para quien elija «Oswald» en la letra de los títulos.
const oswald = Oswald({
  subsets: ['latin', 'latin-ext'],
  weight: ['500'],
  variable: '--font-oswald',
  display: 'swap',
  preload: false
});

// Antes de pintar: tema guardado en el navegador, solo para el acceso; dentro, gana el del servidor.
const appearanceBoot = `document.documentElement.classList.add('first-load');try{var c=JSON.parse(localStorage.getItem('bo-appearance')||'null');if(c&&c.css){var s=document.createElement('style');s.id='appearance-cache';s.textContent=c.css;document.head.appendChild(s)}}catch(e){}`;

export const metadata: Metadata = {
  title: { template: '%s · Hostely', default: 'Hostely' },
  description: 'Backoffice del grupo de restauración.',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Hostely', statusBarStyle: 'default' }
};

// `cover`: la app llega a la muesca; cabecera y barra inferior usan safe-area.
export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f4f8' },
    { media: '(prefers-color-scheme: dark)', color: '#150f1a' }
  ]
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${urbanist.variable} ${oswald.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceBoot }} />
      </head>
      <body className="font-sans antialiased">
        <QueryProvider>{children}</QueryProvider>
        <Toaster richColors closeButton position="bottom-right" />
      </body>
    </html>
  );
}
