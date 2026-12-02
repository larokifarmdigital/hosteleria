'use client';

import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { I18nField } from '@/components/editor/I18nField';
import { TranslationBadge } from '@/components/editor/TranslationBadge';
import { FormImageField } from '@/components/media/FormImageField';
import { Section } from '@/components/shared/Section';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { BRAND_ICON, EXTRA_SERVICES, GOOGLE, PAYMENT_METHODS, type FormValues } from './model';
import type { TabProps } from './types';
import { BrandIconField } from './BrandIconField';
import { MissingNote } from '@/components/editor/MissingNote';


export function SearchTab({ i18n, mediaScope, localeTabs, pendingIn, isAdmin }: TabProps & { isAdmin: boolean }) {
  const { register, control: formControl, formState: { errors } } = useFormContext<FormValues>();
  // Mantener en sync con core/site/domain/models/publishRequirements.ts.
  const [seoImage, logo, payments, services] = useWatch({ control: formControl, name: ['seo.imageAssetId', 'branding.logoAssetId', 'business.paymentMethods', 'business.extraServices'] });
  const need = (ok: boolean) => (ok ? undefined : 'Hace falta para poder publicar.');

  return (
    <div>
      {localeTabs}

      <div className="flex flex-col gap-6">
        <Section title={GOOGLE} description="Título y descripción que se ven en los resultados de búsqueda." badge={<TranslationBadge count={pendingIn(GOOGLE)} />}>
          <div className="flex flex-col gap-5">
            <I18nField name="seo.title" label="Título" required recommendedMax={60} {...i18n} />
            <I18nField name="seo.description" label="Descripción" required multiline recommendedMax={160} hint="Una o dos frases que inviten a entrar." {...i18n} />
            <div>
              <FormImageField name="seo.imageAssetId" label="Foto al compartir el enlace" hint="La que se ve al enviar la web por WhatsApp o redes. Horizontal y de al menos 1600 px de ancho." scope={mediaScope} purpose="hero" />
              {!seoImage && <MissingNote>Pon una foto: hace falta para poder publicar.</MissingNote>}
            </div>
          </div>
        </Section>

        <Section title={BRAND_ICON} description="Una sola imagen cuadrada, en PNG y de al menos 512 × 512 px. Sale en la pestaña del navegador, en el móvil si alguien guarda la web y en Google.">
          <BrandIconField mediaScope={mediaScope} />
          {!logo && <MissingNote>Sube el icono: hace falta para poder publicar.</MissingNote>}
        </Section>

        <Section title="Datos del negocio" description="Google los enseña junto al restaurante en el buscador y en el mapa.">
          <div className="flex flex-col gap-6">
            <Field id="r-price" className="md:max-w-[320px]" label="Precio medio por persona (€)" error={errors.business?.averagePrice?.message} hint="Solo el importe, por ejemplo 35.">
              {control => <TextInput {...control} inputMode="decimal" autoComplete="off" {...register('business.averagePrice')} />}
            </Field>

            <Field id="r-pay" label="Formas de pago" required warning={need((payments?.length ?? 0) > 0)} hint="Las que aceptáis. Google las enseña junto al restaurante.">
              {control => (
                <Controller
                  control={formControl}
                  name="business.paymentMethods"
                  render={({ field }) => (
                    <MultiSelect id={control.id} aria-describedby={control['aria-describedby']} noun="formas de pago" placeholder="Elegir formas de pago" options={PAYMENT_METHODS} value={(field.value ?? []) as string[]} onChange={field.onChange} />
                  )}
                />
              )}
            </Field>

            <Field id="r-service" label="Servicios" required warning={need((services?.length ?? 0) > 0)} hint="Lo que ofrece el local: terraza, menú del día, opciones sin gluten…">
              {control => (
                <Controller
                  control={formControl}
                  name="business.extraServices"
                  render={({ field }) => (
                    <MultiSelect id={control.id} aria-describedby={control['aria-describedby']} noun="servicios" placeholder="Elegir servicios" options={EXTRA_SERVICES} value={(field.value ?? []) as string[]} onChange={field.onChange} />
                  )}
                />
              )}
            </Field>
          </div>
        </Section>

      </div>
    </div>
  );
}
