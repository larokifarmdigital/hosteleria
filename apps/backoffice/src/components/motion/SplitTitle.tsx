/** Cada palabra es una máscara y sus letras suben desde abajo. */
export function SplitTitle({ text, as: Tag = 'h1', className, id }: { text: string; as?: 'h1' | 'h2'; className?: string; id?: string }) {
  let n = 0;
  return (
    <Tag id={id} aria-label={text} data-split tabIndex={-1} className={className ? `${className} outline-none` : 'outline-none'}>
      {text.split(' ').map((word, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.1em] align-top [margin-bottom:-0.1em]">
          {[...word].map((ch, j) => <span key={j} className="ch inline-block" style={{ '--i': n++ } as React.CSSProperties}>{ch}</span>)}
          {i < text.split(' ').length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </Tag>
  );
}
