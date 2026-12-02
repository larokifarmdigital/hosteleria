'use client';

import { useFormContext, useWatch } from 'react-hook-form';
import { I18nField } from '@/components/editor/I18nField';
import { Section } from '@/components/shared/Section';
import { Field } from '@/components/ui/Field';
import { SwitchRow, TextArea, TextInput } from '@/components/ui/inputs';
import type { FormValues } from './model';
import { SocialLinksField } from './SocialLinksField';
import type { TabProps } from './types';

type InputOptions = { hint?: string; type?: string; autoComplete?: string; inputMode?: 'tel' | 'email' | 'url' | 'numeric'; required?: boolean; warning?: string };

/** `show`: los datos y el contacto, o la dirección de la web (solo administradores). */
export function DataTab({ show, i18n, localeTabs, isAdmin }: Pick<TabProps, 'i18n' | 'localeTabs'> & { show: 'data' | 'admin'; isAdmin: boolean }) {
  const { register, control, formState: { errors } } = useFormContext<FormValues>();
  const [acceptsBookings, phone, whatsapp, email, bookingUrl, address, mapUrl, showSocials] = useWatch({ control, name: ['acceptsBookings', 'contact.phone', 'contact.whatsapp', 'contact.email', 'contact.bookingUrl', 'address', 'mapUrl', 'showSocials'] });
  // Sin guardar todavía cuenta como encendido: la web las enseña salvo que se apague.
  const socialsOn = showSocials !== false;
  // Mantener en sync con core/site/domain/models/publishRequirements.ts.
  const needsPhone = !phone?.trim() && !whatsapp?.trim();
  const needsEmail = !!acceptsBookings && !email?.trim() && !bookingUrl?.trim();
  const need = (v: string | undefined) => (v?.trim() ? undefined : 'Hace falta para poder publicar.');
  const req = (v: string | undefined) => ({ required: true, warning: need(v) });

  const text = (id: string, label: string, name: Parameters<typeof register>[0], error?: string, opts?: InputOptions) => (
    <Field id={id} label={label} hint={opts?.hint} error={error} required={opts?.required} warning={opts?.warning}>
      {control => (
        <TextInput {...control} type={opts?.type} inputMode={opts?.inputMode} autoComplete={opts?.autoComplete ?? 'off'} {...register(name)} />
      )}
    </Field>
  );

  // De la dirección dependen los enlaces que ve Google y la comprobación de la web: solo administradores.
  if (show === 'admin') {
    if (!isAdmin) return null;
    return (
      <section aria-labelledby="r-admin-titulo" className="rounded-[12px] border border-dashed border-[color:var(--color-control)] p-4 sm:p-5">
        <h3 id="r-admin-titulo" className="m-0 mb-4 text-[13px] font-semibold text-[color:var(--color-muted)]">Solo administradores</h3>
        {text('r-domain', 'Dirección de la web', 'domain', errors.domain?.message, { inputMode: 'url', required: true, hint: 'Sin «https://»: por ejemplo «www.mirestaurante.com». Es la que se le da a Google como oficial.' })}
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <Section title="Datos básicos">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {text('r-name', 'Nombre del restaurante', 'name', errors.name?.message, { required: true })}
          {text('r-founded', 'Año de apertura', 'foundedYear', errors.foundedYear?.message, { inputMode: 'numeric', hint: 'Si quieres contarlo en la web.' })}
        </div>
      </Section>

      <Section title="Teléfono y correo" description="Con lo que te pueden llamar o escribir.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {text('r-phone', 'Teléfono', 'contact.phone', errors.contact?.phone?.message, { type: 'tel', inputMode: 'tel', required: needsPhone, warning: needsPhone ? 'Pon un teléfono o un WhatsApp: hace falta para poder publicar.' : undefined })}
          {text('r-whatsapp', 'WhatsApp', 'contact.whatsapp', errors.contact?.whatsapp?.message, { type: 'tel', inputMode: 'tel', hint: 'Con prefijo de país, por ejemplo +34 600 000 000.' })}
          {text('r-email', 'Email', 'contact.email', errors.contact?.email?.message, { type: 'email', inputMode: 'email', hint: 'Las reservas del formulario de la web llegan aquí.', required: needsEmail, warning: needsEmail ? 'Con las reservas activadas hace falta un email (o un enlace para reservar) para poder publicar.' : undefined })}
        </div>
      </Section>

      <Section title="Reservas">
        <SwitchRow
          id="r-bookings"
          label="Aceptar reservas desde la web"
          hint="Si lo desactivas, la web no enseña ni el formulario ni el botón de reservar."
          {...register('acceptsBookings')}
        />
        {/* Desactivada: lo escrito se conserva. */}
        <fieldset disabled={!acceptsBookings} aria-describedby={acceptsBookings ? undefined : 'r-bookings-off'} className="m-0 mt-5 min-w-0 border-0 p-0 disabled:opacity-60">
          <legend className="sr-only">Cómo se reserva</legend>
          {!acceptsBookings && (
            <p id="r-bookings-off" className="m-0 mb-4 rounded-[8px] bg-[color:var(--color-surface-2)] px-3 py-2 text-[13.5px] text-[color:var(--color-ink-soft)]">
              Las reservas están desactivadas: estos datos se guardan pero no se ven en la web.
            </p>
          )}
          <div className="flex flex-col gap-5">
            {text('r-booking-url', 'Enlace para reservar', 'contact.bookingUrl', errors.contact?.bookingUrl?.message, { type: 'url', inputMode: 'url', hint: 'Si reservas con otro servicio (Restoo, CoverManager…), pega aquí su enlace: el botón «Reservar» de la web llevará ahí en vez de al formulario. Puedes usar {lang} y se cambiará por el idioma de la página.' })}
            {localeTabs}
            <I18nField name="uiTexts.form.title" label="Título del formulario" required={!!acceptsBookings} hint="Por ejemplo, «Reserva tu mesa»." {...i18n} />
            <I18nField name="uiTexts.form.intro" label="Texto de entrada" required={!!acceptsBookings} hint="Una frase que invite a reservar." multiline rows={2} {...i18n} />
          </div>
        </fieldset>
      </Section>

      <Section title="Dirección">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <div className="sm:col-span-4">{text('r-street', 'Calle y número', 'address.street', errors.address?.street?.message, req(address?.street))}</div>
          <div className="sm:col-span-2">{text('r-postal', 'Código postal', 'address.postalCode', errors.address?.postalCode?.message, req(address?.postalCode))}</div>
          <div className="sm:col-span-3">{text('r-city', 'Ciudad', 'address.city', errors.address?.city?.message, req(address?.city))}</div>
          <div className="sm:col-span-3">{text('r-district', 'Barrio', 'address.district', errors.address?.district?.message, { hint: 'Ayuda a que te encuentren quienes buscan en tu zona.' })}</div>
          <div className="sm:col-span-3">{text('r-province', 'Provincia', 'address.province', errors.address?.province?.message)}</div>
          <div className="sm:col-span-3">{text('r-country', 'País', 'address.country', errors.address?.country?.message, req(address?.country))}</div>
          <Field id="r-map" className="sm:col-span-6" label="Mapa de Google" required warning={need(mapUrl ?? undefined)} error={errors.mapUrl?.message} hint="En Google Maps: Compartir → Insertar un mapa → Copiar HTML. Pégalo aquí tal cual.">
            {control => <TextArea {...control} rows={3} autoComplete="off" spellCheck={false} {...register('mapUrl')} />}
          </Field>
        </div>
      </Section>

      <Section title="Redes sociales" description="Añade las redes del local y pega el enlace completo de cada perfil.">
        <SwitchRow id="r-show-socials" label="Mostrar las redes en la web" {...register('showSocials')} />
        <fieldset disabled={!socialsOn} aria-describedby={socialsOn ? undefined : 'r-socials-off'} className="m-0 mt-5 min-w-0 border-0 p-0 disabled:opacity-60">
          <legend className="sr-only">Enlaces de las redes</legend>
          {!socialsOn && (
            <p id="r-socials-off" className="m-0 mb-4 rounded-[8px] bg-[color:var(--color-surface-2)] px-3 py-2 text-[13.5px] text-[color:var(--color-ink-soft)]">
              Las redes están ocultas: los enlaces se guardan pero no se ven en la web.
            </p>
          )}
          <SocialLinksField />
        </fieldset>
      </Section>

    </div>
  );
}
