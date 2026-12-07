import { cn } from '@/lib/utils';

export interface Column {
  label: string;
  /** Columna sin título visible (foto, acciones): el nombre queda solo para lectores de pantalla. */
  hidden?: boolean;
}

/** Tabla con scroll horizontal propio para que en móvil no desborde la página.
 *  El contenedor es enfocable para poder desplazarlo con el teclado, y `relative`
 *  para que los `sr-only` (absolute) de dentro no ensanchen el documento. */
export function Table({ caption, columns, children, className }: { caption: string; columns: Column[]; children: React.ReactNode; className?: string }) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      data-enter="card"
      className={cn('surface-card relative overflow-x-auto rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2', className)}
    >
      <table className="w-full border-collapse text-[13.5px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map(col => (
              <th
                key={col.label}
                scope="col"
                className="whitespace-nowrap border-b border-[color:var(--color-border)] px-4 pb-2.5 pt-4 text-left text-[13px] font-medium text-[color:var(--color-muted)]"
              >
                {col.hidden ? <span className="sr-only">{col.label}</span> : col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td {...props} className={cn('border-b border-[color:var(--color-border)] px-4 py-3 align-middle transition-colors', className)} />;
}
