'use client';

import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { ApiError, ErrorCode, type SiteEvent, type SiteEventButtonKind, type SiteEventInput, type Space } from '@hosteleria/api-client';
import { I18nField } from '@/components/editor/I18nField';
import { ImageField } from '@/components/media/ImageField';
import { LocaleTabs } from '@/components/space/LocaleTabs';
import { Button } from '@/components/shared/Button';
import { Field } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { TimePicker } from '@/components/ui/TimePicker';
import { Checkbox, FormSelect, TextInput } from '@/components/ui/inputs';
import { showSuccessToast, useErrorToast } from '@/lib/api';
import { i18nFromForm, i18nToForm, type I18nValues } from '@/lib/forms/i18n';
import { gapsByLocale, translationGaps } from '@/lib/forms/translations';
import { useCreateEvent, useUpdateEvent } from '@/lib/query/hooks';
import { EVENT_DESCRIPTION_MAX, EVENT_TITLE_MAX, addDays, publishIssues, type EventContent, type EventIssue } from '@/core/events/domain';
import { BUTTON_LABELS } from './eventFormat';
import { EventPreview, type EventPreviewData } from './EventPreview';
import { useEditor } from '@/components/site-editor/EditorContext';

interface FormValues {
  title: I18nValues;
  description: I18nValues;
  date: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  /** Varios días seguidos (una feria, una semana de algo): pide el último día. */
  multiDay: boolean;
  endDate: string;
  spaceId: string;
  imageAssetId: string | null;
  buttonKind: '' | SiteEventButtonKind;
  buttonUrl: string;
}

interface Props {
  restaurantSlug: string;
  locales: string[];
  defaultLocale: string;
  localeNames: Record<string, string>;
  spaces: Pick<Space, 'id' | 'name'>[];
  /** Al editar. */
  event: SiteEvent | null;
  /** Al duplicar: el contenido de otro, sin fechas. */
  copyOf?: SiteEvent | null;
  onClose: () => void;
}

function toForm(e: SiteEvent | null | undefined, locales: string[], keepDates: boolean): FormValues {
  const date = keepDates ? e?.startDate ?? '' : '';
  const endDate = keepDates ? e?.endDate ?? '' : '';
  const startTime = e?.startTime ?? '';
  const endTime = e?.endTime ?? '';
  // Varios días = acaba otro día que no es «la misma noche, de madrugada».
  const overnight = !!date && endDate === addDays(date, 1) && !!startTime && !!endTime && endTime <= startTime;
  return {
    title: i18nToForm(e?.title, locales),
    description: i18nToForm(e?.description, locales),
    date,
    allDay: e?.allDay ?? false,
    startTime,
    endTime,
    multiDay: !!date && !!endDate && endDate !== date && !overnight,
    endDate,
    spaceId: e?.spaceId ?? '',
    imageAssetId: e?.imageAssetId ?? null,
    buttonKind: e?.buttonKind ?? '',
    buttonUrl: e?.buttonUrl ?? ''
  };
}

/** Lo escrito, con la forma del api. Sin «varios días», un fin anterior al inicio es de madrugada del día siguiente. */
function toContent(v: FormValues, original: SiteEvent | null): EventContent {
  const date = v.date || null;
  const startTime = v.allDay ? null : v.startTime || null;
  const endTime = v.allDay ? null : v.endTime || null;
  let endDate: string | null = v.multiDay ? v.endDate || null : date;
  if (!v.multiDay && date && startTime && endTime && endTime <= startTime) endDate = addDays(date, 1);
  const kind = v.buttonKind || null;
  return {
    spaceId: v.spaceId || null,
    title: i18nFromForm(original?.title, v.title),
    description: i18nFromForm(original?.description, v.description),
    imageAssetId: v.imageAssetId,
    startDate: date,
    startTime,
    endDate,
    endTime,
    allDay: v.allDay,
    buttonKind: kind,
    buttonUrl: kind && kind !== 'call' && v.buttonUrl.trim() ? v.buttonUrl.trim() : null
  };
}

const ISSUE_FIELD: Record<EventIssue['field'], keyof FormValues | null> = {
  title: 'title', description: 'description', startDate: 'date', startTime: 'startTime', endDate: 'endDate', endTime: 'endTime',
  ended: 'date', buttonUrl: 'buttonUrl', buttonKind: 'buttonKind', allDay: null, spaceId: null, imageAssetId: null
};

export function EventDialog({ restaurantSlug, locales, defaultLocale, localeNames, spaces, event, copyOf, onClose }: Props) {
  const [locale, setLocale] = useState(defaultLocale);
  const form = useForm<FormValues>({ defaultValues: toForm(event ?? copyOf, locales, !copyOf) });
  const { register, watch, setValue, setError, clearErrors, setFocus, handleSubmit, formState: { errors, isDirty } } = form;
  const create = useCreateEvent(restaurantSlug);
  const update = useUpdateEvent(restaurantSlug, { toast: false });
  const toastError = useErrorToast();
  const saving = create.isPending || update.isPending;
  const published = event?.state === 'published';
  const defaultName = (localeNames[defaultLocale] ?? defaultLocale).toLowerCase();

  const allDay = watch('allDay');
  const multiDay = watch('multiDay');
  const buttonKind = watch('buttonKind');
  const date = watch('date');
  const startTime = watch('startTime');
  const endTime = watch('endTime');
  const overnight = !allDay && !multiDay && !!startTime && !!endTime && endTime <= startTime;
  const { restaurant } = useEditor();

  // Vista previa en vivo: lo escrito, con la forma que tendrá al guardar.
  const live = toContent(watch(), event);
  const spaceName = live.spaceId ? spaces.find(s => s.id === live.spaceId)?.name : undefined;
  const previewIn = (code: string): EventPreviewData => ({
    title: live.title[code]?.trim() ? live.title[code]! : live.title[defaultLocale] ?? '',
    description: live.description[code]?.trim() ? live.description[code]! : live.description[defaultLocale] ?? '',
    startDate: live.startDate, endDate: live.endDate, startTime: live.startTime, endTime: live.endTime, allDay: live.allDay,
    imageAssetId: live.imageAssetId, buttonKind: live.buttonKind, buttonUrl: live.buttonUrl, spaceName
  });

  const showIssues = (issues: EventIssue[], values: FormValues) => {
    let first: string | null = null;
    for (const issue of issues) {
      let field = ISSUE_FIELD[issue.field];
      if (!field) continue;
      if (field === 'endDate' && !values.multiDay) field = values.allDay ? 'date' : 'endTime';
      const name = field === 'title' ? `title.${defaultLocale}` : field;
      setError(name as keyof FormValues, { message: field === 'title' ? `Escribe el título en ${defaultName}.` : issue.message });
      first ??= name;
    }
    if (first) {
      if (first.startsWith('title.')) setLocale(defaultLocale);
      setTimeout(() => setFocus(first as keyof FormValues), 0);
    }
  };

  const save = (publish: boolean) => handleSubmit(async values => {
    clearErrors();
    const content = toContent(values, event);
    const state = publish || published ? 'published' : 'draft';
    // Un borrador se puede guardar a medias, pero con título: es como se le reconoce en la lista.
    const issues = state === 'published'
      ? publishIssues(content, defaultLocale).filter(i => !(published && event?.ended && i.field === 'ended'))
      : content.title[defaultLocale]?.trim() ? [] : [{ field: 'title' as const, message: '' }];
    if (values.multiDay && values.date && !values.endDate) issues.push({ field: 'endDate', message: 'Elige el último día.' });
    if (issues.length > 0) { showIssues(issues, values); return; }

    const body: SiteEventInput = { ...content, state };
    try {
      if (event) await update.mutateAsync({ id: event.id, body });
      else await create.mutateAsync(body);
      showSuccessToast(
        state === 'published' ? (published ? 'Evento guardado' : 'Evento publicado') : 'Borrador guardado',
        state === 'published' ? 'Sale en tu web en uno o dos minutos y se quita solo al terminar.' : 'No sale en tu web hasta que lo publiques.'
      );
      onClose();
    } catch (err) {
      if (ApiError.is(err) && err.code === ErrorCode.EVENT_NOT_PUBLISHABLE) {
        const details = (err.body as { details?: EventIssue[] } | null)?.details ?? [];
        showIssues(details.length > 0 ? details : [{ field: 'ended', message: err.message }], values);
      } else {
        toastError(err);
      }
    }
  });

  const requestClose = () => {
    if (saving) return;
    if (isDirty && !window.confirm('Tienes cambios sin guardar. Si cierras ahora, se perderán. ¿Cerrar de todos modos?')) return;
    onClose();
  };

  const i18n = { locales, activeLocale: locale, localeNames, defaultLocale };
  const pending = gapsByLocale(translationGaps(
    [{ name: 'title', label: 'Título', section: '' }, { name: 'description', label: 'Descripción', section: '' }],
    { title: watch('title'), description: watch('description') },
    locales
  ));
  const scope = { restaurantSlug, locales, defaultLocale, localeNames, activeLocale: locale };

  const footer = (
    <div className="flex w-full flex-wrap justify-end gap-2.5">
      <Button disabled={saving} onClick={requestClose}>Cancelar</Button>
      {published ? (
        <Button variant="primary" disabled={saving} onClick={save(true)}>{saving ? 'Guardando…' : 'Guardar'}</Button>
      ) : (
        <>
          <Button disabled={saving} onClick={save(false)}>Guardar borrador</Button>
          <Button variant="primary" disabled={saving} onClick={save(true)}>{saving ? 'Guardando…' : 'Publicar en la web'}</Button>
        </>
      )}
    </div>
  );

  return (
    <Modal
      open
      onClose={requestClose}
      size="xl"
      title={event ? 'Editar evento' : 'Nuevo evento'}
      description={published ? 'Está en tu web: lo que cambies sale en uno o dos minutos.' : undefined}
      footer={footer}
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <FormProvider {...form}>
        <form noValidate onSubmit={e => { e.preventDefault(); void save(published)(); }} className="flex flex-col gap-6">
          <div>
            <LocaleTabs locales={locales} value={locale} onChange={setLocale} names={localeNames} missing={pending} first={defaultLocale} compact />
            <div className="flex flex-col gap-5">
              <I18nField
                name="title"
                label="Título"
                hint={`Corto y claro: «Jazz en la terraza», «Calçotada». Como mucho ${EVENT_TITLE_MAX} caracteres (lo que admite Google).`}
                recommendedMax={EVENT_TITLE_MAX}
                required
                errorFor={defaultLocale}
                error={errors.title?.[defaultLocale]?.message}
                {...i18n}
              />
              <I18nField
                name="description"
                label="Descripción"
                hint="Qué es, qué incluye, precio si lo tiene. Opcional."
                multiline
                rows={4}
                recommendedMax={EVENT_DESCRIPTION_MAX}
                {...i18n}
              />
            </div>
          </div>

          <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
            <legend className="mb-3 p-0 text-[15px] font-bold tracking-[-0.005em]">Cuándo</legend>
            <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
              <Field id="ev-date" label={multiDay ? 'Primer día' : 'Día'} error={errors.date?.message} required className="w-[200px]">
                {c => <TextInput {...c} type="date" {...register('date')} />}
              </Field>
              {multiDay && (
                <Field id="ev-end-date" label="Último día" error={errors.endDate?.message} required className="w-[200px]">
                  {c => <TextInput {...c} type="date" min={date || undefined} {...register('endDate')} />}
                </Field>
              )}
            </div>
            {!allDay && (
              <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
                <Field id="ev-start" label="Empieza" error={errors.startTime?.message} required>
                  {c => (
                    <TimePicker id={c.id} describedBy={c['aria-describedby']} invalid={c['aria-invalid']} label="Empieza"
                      value={startTime} onChange={v => { setValue('startTime', v, { shouldDirty: true }); clearErrors('startTime'); }} />
                  )}
                </Field>
                <Field id="ev-end" label="Termina" error={errors.endTime?.message} required
                  hint={overnight ? 'Acaba de madrugada: se entiende que es al día siguiente.' : undefined}>
                  {c => (
                    <TimePicker id={c.id} describedBy={c['aria-describedby']} invalid={c['aria-invalid']} label="Termina"
                      value={endTime} onChange={v => { setValue('endTime', v, { shouldDirty: true }); clearErrors('endTime'); }} />
                  )}
                </Field>
              </div>
            )}
            <div className="flex flex-wrap gap-x-6">
              <Checkbox id="ev-all-day" label="Todo el día" {...register('allDay')} />
              <Checkbox id="ev-multi-day" label="Dura varios días" {...register('multiDay')} />
            </div>
          </fieldset>

          {spaces.length > 1 && (
            <Field id="ev-space" label="Dónde" hint="Si es de un espacio, sale también en la página de ese espacio.">
              {c => (
                <FormSelect {...c} control={form.control} name="spaceId">
                  <option value="">Todo el restaurante</option>
                  {spaces.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </FormSelect>
              )}
            </Field>
          )}

          <ImageField
            label="Foto"
            hint="Opcional, pero un evento con foto se ve mucho mejor. Mejor horizontal."
            scope={scope}
            purpose="dish"
            assetId={watch('imageAssetId')}
            onChange={asset => setValue('imageAssetId', asset?.id ?? null, { shouldDirty: true })}
            showDescription
          />

          <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
            <legend className="mb-3 p-0 text-[15px] font-bold tracking-[-0.005em]">Botón</legend>
            <Field id="ev-button" label="Qué hace el botón" className="max-w-[320px]">
              {c => (
                <FormSelect {...c} control={form.control} name="buttonKind">
                  <option value="">Sin botón</option>
                  {(Object.keys(BUTTON_LABELS) as SiteEventButtonKind[]).map(k => <option key={k} value={k}>{BUTTON_LABELS[k]}</option>)}
                </FormSelect>
              )}
            </Field>
            {buttonKind && buttonKind !== 'call' && (
              <Field
                id="ev-button-url"
                label="Enlace"
                required={buttonKind !== 'book'}
                hint={buttonKind === 'book' ? 'Vacío: lleva a tu forma de reservar de siempre (enlace de reservas o teléfono).' : 'Tiene que empezar por https://'}
                error={errors.buttonUrl?.message}
              >
                {c => <TextInput {...c} type="url" inputMode="url" autoComplete="off" placeholder="https://" {...register('buttonUrl')} />}
              </Field>
            )}
            {buttonKind === 'call' && <p className="m-0 text-[13px] text-[color:var(--color-muted)]">Llama al teléfono del restaurante.</p>}
          </fieldset>
        </form>
      </FormProvider>
      <aside aria-label="Vista previa del evento" className="max-lg:border-t max-lg:border-[color:var(--color-border)] max-lg:pt-6 lg:sticky lg:top-0">
        <EventPreview
          data={previewIn(locale)}
          googleData={previewIn(defaultLocale)}
          locale={locale}
          defaultLocale={defaultLocale}
          restaurantSlug={restaurantSlug}
          restaurantName={restaurant.name}
          logoUrl={restaurant.logoUrl}
          acceptsBookings={restaurant.acceptsBookings}
          bookingUrl={restaurant.contact?.bookingUrl}
        />
      </aside>
      </div>
    </Modal>
  );
}
