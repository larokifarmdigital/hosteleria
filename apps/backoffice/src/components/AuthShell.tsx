import Image, { type StaticImageData } from 'next/image';
import casabella from '@/assets/login/casabella.webp';
import guixot from '@/assets/login/guixot.webp';
import laPrincipal from '@/assets/login/la-principal.webp';
import ocana from '@/assets/login/ocana.webp';
import pubilla from '@/assets/login/pubilla.webp';
import roure from '@/assets/login/roure.webp';
import { BrandLogo } from '@/components/shared/BrandLogo';

const COLUMNS: { src: StaticImageData; name: string }[][] = [
  [{ src: casabella, name: 'Casabella' }, { src: ocana, name: 'Ocaña' }],
  [{ src: pubilla, name: 'La Pubilla' }, { src: roure, name: 'El Roure' }],
  [{ src: laPrincipal, name: 'La Principal' }, { src: guixot, name: 'Guixot' }]
];

function Photo({ src, name, priority }: { src: StaticImageData; name: string; priority?: boolean }) {
  return (
    <figure className="relative m-0 aspect-[4/3] lg:aspect-[3/4] overflow-hidden rounded-[20px] bg-[#3a1a52]">
      <Image src={src} alt="" sizes="(min-width: 1024px) 14vw, 30vw" placeholder="blur" priority={priority} className="h-full w-full object-cover" />
      <figcaption className="absolute bottom-2.5 left-2.5 rounded-full bg-[#2b0e42]/85 px-2.5 py-1 text-[12px] font-medium text-[#f3ecf7] backdrop-blur-sm">
        {name}
      </figcaption>
    </figure>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Panel de marca: siempre ciruela, también con el tema claro. */}
      <section aria-label="Hostely" className="auth-brand relative isolate overflow-hidden bg-[#2b0e42] text-[#f3ecf7] lg:sticky lg:top-0 lg:h-screen">
        <div aria-hidden className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-[#5e2258] opacity-60 blur-3xl" />
        <div className="flex h-full flex-col px-6 pb-0 pt-6 sm:px-10 sm:pt-9 lg:px-14 lg:pt-12">
          <BrandLogo height={34} forceDark />
          <div className="mt-8 lg:mt-14">
            <p className="m-0 max-w-[17ch] text-[30px] font-medium leading-[1.08] tracking-[-0.02em] [text-wrap:balance] sm:text-[38px] lg:text-[48px]">
              Las webs de tus restaurantes, <span className="text-[#fe791a]">en un solo sitio.</span>
            </p>
            <span aria-hidden className="mt-5 block h-[6px] w-24 rounded-full bg-[#fe791a]" />
            <p className="m-0 mt-5 max-w-[42ch] text-[15px] leading-[1.6] text-[#d9c6e8] max-lg:hidden">
              Carta, horarios, fotos y textos de cada local. Cambias aquí y publicas cuando quieras.
            </p>
          </div>
                    <div aria-hidden className="auth-photos relative mt-8 grid grid-cols-3 pb-6 lg:pb-0 lg:flex-1 gap-3 sm:gap-4 lg:mt-12 lg:gap-5">
            {COLUMNS.map((col, i) => (
              <div key={i} className={['grid content-start gap-3 sm:gap-4 lg:gap-5', i === 1 ? 'lg:translate-y-16' : '', i === 2 ? 'lg:translate-y-6' : ''].join(' ')}>
                {col.map((p, j) => <div key={p.name} className={j > 0 ? 'max-lg:hidden' : undefined}><Photo {...p} priority={j === 0} /></div>)}
              </div>
            ))}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(transparent,#2b0e42)] max-lg:hidden" />
          </div>
        </div>
      </section>

      <div className="flex items-center justify-center px-5 py-10 sm:px-10 lg:min-h-screen lg:py-12">
        <div className="auth-card w-full max-w-[400px]">
          {children}
        </div>
      </div>
    </main>
  );
}
