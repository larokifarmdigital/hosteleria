/** Aviso de algo que falta para publicar; no impide guardar. */
export function MissingNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-0 mt-2 flex items-start gap-1.5 text-[13px] font-medium leading-[1.45] text-[color:var(--color-warn-fg)]">
      <span aria-hidden className="mt-[5px] inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-current" />
      {children}
    </p>
  );
}
