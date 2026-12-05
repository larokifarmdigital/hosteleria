'use client';

import { useRef, useState } from 'react';
import type { StaticImageData } from 'next/image';
import { useFormContext, useWatch } from 'react-hook-form';
import type { SocialNetwork } from '@hosteleria/api-client';
import { Button } from '@/components/shared/Button';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { SvgIcon } from '@/components/ui/SvgIcon';
import facebookIcon from '@/assets/icons/facebook.svg';
import instagramIcon from '@/assets/icons/instagram.svg';
import linkedinIcon from '@/assets/icons/linkedin.svg';
import pinterestIcon from '@/assets/icons/pinterest.svg';
import telegramIcon from '@/assets/icons/telegram.svg';
import threadsIcon from '@/assets/icons/threads.svg';
import tiktokIcon from '@/assets/icons/tiktok.svg';
import twitterIcon from '@/assets/icons/twitter.svg';
import whatsappIcon from '@/assets/icons/whatsapp.svg';
import youtubeIcon from '@/assets/icons/youtube.svg';
import plusIcon from '@/assets/icons/plus.svg';
import trashIcon from '@/assets/icons/trash-2.svg';
import { SOCIAL_NETWORKS, type FormValues } from './model';

const ICON: Record<SocialNetwork, StaticImageData> = {
  facebook: facebookIcon,
  instagram: instagramIcon,
  linkedin: linkedinIcon,
  pinterest: pinterestIcon,
  telegram: telegramIcon,
  threads: threadsIcon,
  tiktok: tiktokIcon,
  twitter: twitterIcon,
  whatsapp: whatsappIcon,
  youtube: youtubeIcon
};

export function SocialLinksField() {
  const { register, setValue, control, formState: { errors } } = useFormContext<FormValues>();
  const socials = useWatch({ control, name: 'socials' }) ?? {};
  const [picking, setPicking] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);

  const added = SOCIAL_NETWORKS.filter(n => socials[n.value] !== undefined);
  const available = SOCIAL_NETWORKS.filter(n => socials[n.value] === undefined);

  const add = (network: SocialNetwork) => {
    setValue(`socials.${network}`, '', { shouldDirty: true });
    setPicking(false);
    requestAnimationFrame(() => document.getElementById(`r-social-${network}`)?.focus());
  };
  const remove = (network: SocialNetwork) => {
    setValue(`socials.${network}`, undefined, { shouldDirty: true });
    requestAnimationFrame(() => addRef.current?.focus());
  };

  return (
    <div className="flex flex-col gap-3">
      {added.length === 0 && (
        <p className="m-0 text-[14px] text-[color:var(--color-muted)]">Aún no hay redes. Añade las que tenga el local.</p>
      )}

      {added.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {added.map(n => (
            <li key={n.value} className="flex items-end gap-3">
              <span className="mb-1 grid size-9 shrink-0 place-items-center rounded-[8px] bg-[color:var(--color-surface-2)]">
                <SvgIcon src={ICON[n.value]} size={22} />
              </span>
              <Field id={`r-social-${n.value}`} label={n.label} error={errors.socials?.[n.value]?.message} className="flex-1">
                {fieldControl => (
                  <TextInput {...fieldControl} type="url" inputMode="url" autoComplete="off" placeholder={n.placeholder} {...register(`socials.${n.value}`)} />
                )}
              </Field>
              <button
                type="button"
                onClick={() => remove(n.value)}
                className="mb-0.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-[8px] border-0 bg-transparent text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-danger-soft)] hover:text-[color:var(--color-danger)] sm:size-10"
              >
                <SvgIcon src={trashIcon} size={16} tint />
                <span className="sr-only">Quitar {n.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {available.length > 0 && (
        <div>
          <Button ref={addRef} size="sm" aria-expanded={picking} aria-controls="r-social-picker" onClick={() => setPicking(p => !p)}>
            <SvgIcon src={plusIcon} size={16} tint />
            Añadir red social
          </Button>
          {picking && (
            <ul
              id="r-social-picker"
              aria-label="Redes que se pueden añadir"
              onKeyDown={e => {
                if (e.key === 'Escape') { setPicking(false); addRef.current?.focus(); }
              }}
              className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 lg:grid-cols-5">
              {available.map(n => (
                <li key={n.value}>
                  <button
                    type="button"
                    onClick={() => add(n.value)}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[8px] border border-[color:var(--color-control)] bg-[color:var(--color-surface)] px-3 py-2 text-left text-[13.5px] font-medium text-[color:var(--color-ink-soft)] hover:border-[color:var(--color-ink-soft)] hover:text-[color:var(--color-ink)]"
                  >
                    <SvgIcon src={ICON[n.value]} size={20} />
                    {n.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
