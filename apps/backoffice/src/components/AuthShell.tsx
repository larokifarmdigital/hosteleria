/** Colores de comida del collage; no son de la marca. */
const PLATES: [string, string][] = [
  ['#d9a35a', '#7a4210'], ['#e9c48a', '#c47a2c'], ['#f2b25c', '#d9541e'], ['#cdb79e', '#5a3a24'], ['#e8b7a6', '#9b2c22'],
  ['#f1c27d', '#c4471f'], ['#e3b08a', '#8f3d27'], ['#e7d3a8', '#b07a3a'], ['#c9b9a3', '#3d2b1f'], ['#f0d3a0', '#a86b2c']
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-6 sm:px-6">
      <div className="grid w-full max-w-[900px] grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,420px)] lg:gap-10">
        <figure aria-hidden className="auth-collage relative m-0 h-[200px] overflow-hidden rounded-[28px] bg-[color:var(--color-secondary)] lg:h-[min(720px,calc(100vh-48px))] lg:min-h-[520px]">
          <div className="absolute inset-[-6%] grid rotate-[-6deg] grid-cols-5 gap-3 lg:grid-cols-3">
            {Array.from({ length: 15 }, (_, i) => {
              const [bg, plate] = PLATES[i % PLATES.length];
              return (
                <div key={i} className="relative aspect-[3/4] overflow-hidden rounded-[18px]" style={{ background: bg }}>
                  <span className="absolute left-1/2 top-[55%] aspect-square w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: plate }} />
                  <span className="absolute left-[38%] top-[44%] aspect-square w-[20%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/35" />
                </div>
              );
            })}
          </div>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,color-mix(in_srgb,var(--color-secondary)_70%,transparent))]" />
          <figcaption className="absolute inset-x-4 bottom-4 z-[1] grid gap-0.5 rounded-[18px] bg-[color:var(--color-secondary)] px-4 py-3.5 text-[color:var(--color-on-secondary)]">
            <b className="font-semibold">Hostelería</b>
            <span className="text-[14px]">Las webs de tus restaurantes, en un solo sitio</span>
          </figcaption>
        </figure>
        <div className="auth-card surface-card rounded-[28px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-7 shadow-[var(--shadow-lg)] sm:p-8">
          <div className="mb-5 flex items-center gap-2 text-[18px] font-medium">
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full border-2 border-current text-[11px] font-bold">H</span>
            hostelería
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
