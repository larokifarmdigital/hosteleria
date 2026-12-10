'use client';

import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, CircleHelp, LogOut, Monitor, Moon, Search, Sun, UserRound, Users } from 'lucide-react';
import type { SessionUser } from '@hosteleria/api-client';
import { logoutAction } from '@/lib/actions';
import { useSession } from '@/lib/query/hooks';
import { cn } from '@/lib/utils';
import { useTheme } from '@/components/appearance/AppearanceProvider';
import { HelpDialog } from './HelpDialog';
import { useIntentPrefetch } from '@/lib/navigation/useIntentPrefetch';

const ROLE_LABEL: Record<SessionUser['role'], string> = { admin: 'Administración', editor: 'Gestor' };

function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('');
}

const ITEM = 'flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-[14.5px] text-[color:var(--color-ink)] no-underline outline-none data-[highlighted]:bg-[color:var(--color-surface-2)]';
const ICON = 'h-[18px] w-[18px] flex-shrink-0 text-[color:var(--color-muted)]';
const SEP = 'my-1.5 h-px bg-[color:var(--color-border)]';

const THEMES = [
  { value: 'light', label: 'Claro', Icon: Sun },
  { value: 'dark', label: 'Oscuro', Icon: Moon },
  { value: 'system', label: 'Del sistema', Icon: Monitor }
] as const;

export function AccountMenu() {
  const { data: user } = useSession();
  const { theme, setTheme } = useTheme();
  const trigger = useRef<HTMLButtonElement>(null);
  const [leaving, startLeaving] = useTransition();
  const [helpOpen, setHelpOpen] = useState(false);
  const intent = useIntentPrefetch();
  if (!user) return null;

  return (
    <>
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        ref={trigger}
        aria-label={`Tu cuenta: ${user.name}`}
        className="grid h-[42px] w-[42px] flex-shrink-0 cursor-pointer place-items-center rounded-full border-2 border-[color:var(--color-border-strong)] bg-[color:var(--color-secondary)] text-[14px] font-bold text-[color:var(--color-on-secondary)] transition-[scale] active:scale-[0.94]"
      >
        <span aria-hidden>{initialsOf(user.name)}</span>
      </DropdownMenu.Trigger>
      {/* Sin portal: el menú queda dentro de la cabecera (un landmark), no suelto en <body>. */}
      <DropdownMenu.Content align="end" sideOffset={10} className="z-[60] w-[min(280px,calc(100vw-24px))] rounded-[18px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2 shadow-[var(--shadow-lg)]">
        <div className="px-2.5 pb-2 pt-1.5">
          <p className="m-0 truncate text-[15px] font-semibold">{user.name}</p>
          <p className="m-0 truncate text-[13px] text-[color:var(--color-muted)]">{user.email} · {ROLE_LABEL[user.role]}</p>
        </div>
        <DropdownMenu.Separator className={SEP} />
        <DropdownMenu.RadioGroup
          aria-label="Tema"
          value={theme}
          onValueChange={v => setTheme(v as (typeof THEMES)[number]['value'], trigger.current)}
        >
          {THEMES.map(({ value, label, Icon }) => (
            <DropdownMenu.RadioItem key={value} value={value} onSelect={e => e.preventDefault()} className={cn(ITEM, 'data-[state=checked]:font-semibold')}>
              <Icon aria-hidden className={ICON} />{label}
              <DropdownMenu.ItemIndicator className="ml-auto"><Check aria-hidden className="h-4 w-4 text-[color:var(--color-accent-fg)]" /></DropdownMenu.ItemIndicator>
            </DropdownMenu.RadioItem>
          ))}
        </DropdownMenu.RadioGroup>
        <DropdownMenu.Separator className={SEP} />
        {/* En el móvil la lupa no cabe en la cabecera: el buscador se abre desde aquí. */}
        <DropdownMenu.Item onSelect={() => setTimeout(() => window.dispatchEvent(new Event('open-search')), 0)} className={cn(ITEM, 'sm:hidden')}>
          <Search aria-hidden className={ICON} />Buscar
        </DropdownMenu.Item>
        <DropdownMenu.Item asChild><Link href="/account" {...intent('/account')} className={ITEM}><UserRound aria-hidden className={ICON} />Mi cuenta</Link></DropdownMenu.Item>
        {/* Se abre tras cerrarse el menú: así el foco vuelve bien al avatar al cerrar el diálogo. */}
        <DropdownMenu.Item onSelect={() => setTimeout(() => setHelpOpen(true), 0)} className={ITEM}>
          <CircleHelp aria-hidden className={ICON} />Ayuda y soporte
        </DropdownMenu.Item>
        {user.role === 'admin' && (
          <>
            <DropdownMenu.Separator className={SEP} />
            <DropdownMenu.Label className="px-2.5 pb-1 pt-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">Administración</DropdownMenu.Label>
            <DropdownMenu.Item asChild><Link href="/settings" {...intent('/settings')} className={ITEM}><Users aria-hidden className={ICON} />Usuarios</Link></DropdownMenu.Item>
          </>
        )}
        <DropdownMenu.Separator className={SEP} />
        <DropdownMenu.Item
          disabled={leaving}
          onSelect={() => startLeaving(() => logoutAction())}
          className={cn(ITEM, 'text-[color:var(--color-danger)] data-[highlighted]:bg-[color:var(--color-danger-soft)]')}
        >
          <LogOut aria-hidden className="h-[18px] w-[18px] flex-shrink-0" />{leaving ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
    {helpOpen && <HelpDialog user={user} onClose={() => setHelpOpen(false)} />}
    </>
  );
}
