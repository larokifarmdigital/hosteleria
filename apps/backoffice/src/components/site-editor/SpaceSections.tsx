'use client';

import { FormProvider, useWatch } from 'react-hook-form';
import { I18nField } from '@/components/editor/I18nField';
import { ScheduleEditor } from '@/components/editor/ScheduleEditor';
import { ImageField } from '@/components/media/ImageField';
import { ImageListField } from '@/components/media/ImageListField';
import { Section } from '@/components/shared/Section';
import { LocaleTabs } from '@/components/space/LocaleTabs';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { useEditor, useSpaceDraft } from './EditorContext';
import { COVER, HOURS_DATA, INTRO } from './spaceForm';
import { CONTENT_LIMITS } from '@/core/shared/domain';
import { MissingNote } from '@/components/editor/MissingNote';
import { MIN_GALLERY_ITEMS } from '@/core/site/domain/models/publishRequirements';

export type SpaceSectionKey = 'cover' | 'photos' | 'hours' | 'details' | 'name';

/** Lo que se edita de un espacio en cada sección del editor. */
export function SpaceSection({ show }: { show: SpaceSectionKey }) {
  const draft = useSpaceDraft();
  const { restaurant, locales, localeNames, defaultLocale, locale, setLocale } = useEditor();
  if (!draft) return null;
  const { form, translations } = draft;
  const { register, formState: { errors } } = form;

  const i18n = { locales, activeLocale: locale, localeNames, defaultLocale };
  const mediaScope = { restaurantSlug: restaurant.slug, locales, defaultLocale, localeNames, activeLocale: locale };
  const localeTabs = <LocaleTabs locales={locales} value={locale} onChange={setLocale} names={localeNames} missing={translations.byLocale} first={defaultLocale} />;

  return (
    <FormProvider {...form}>
      {show === 'cover' && (
        <div>
          {localeTabs}
          <div className="flex flex-col gap-8">
            <CoverFields i18n={i18n} mediaScope={mediaScope} />
            <Section title={INTRO} description="Lo que se lee justo después de la portada.">
              <div className="flex flex-col gap-5">
                <I18nField name="manifesto.eyebrow" label="Texto pequeño sobre el título" hint="Una o dos palabras, por ejemplo «Nuestra casa»." {...i18n} />
                <I18nField name="manifesto.text" label="Texto" required emphasis="rich" {...i18n} />
                <I18nField name="hero.note" label="Texto breve" required emphasis="rich" rows={3} recommendedMax={240} hint="Una o dos frases que acompañan a la presentación." {...i18n} />
              </div>
            </Section>
          </div>
        </div>
      )}

      {show === 'photos' && (
        <GalleryField mediaScope={mediaScope} />
      )}

      {show === 'hours' && (
        <div className="flex flex-col gap-8">
          <ScheduleEditor />
          <div>
            {localeTabs}
            <Section title={HOURS_DATA} description="Dos datos cortos que acompañan al horario en la web. Opcionales.">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <I18nField name="hero.metaLeft" label="Primer dato" hint="Por ejemplo, «365 días»." {...i18n} />
                <I18nField name="hero.metaRight" label="Segundo dato" hint="Por ejemplo, «Hasta las 3:00»." {...i18n} />
              </div>
            </Section>
          </div>
        </div>
      )}

      {show === 'name' && (
        <Field id="s-name" label="Nombre" error={errors.name?.message} required>
          {c => <TextInput {...c} autoComplete="off" {...register('name')} />}
        </Field>
      )}

      {show === 'details' && (
        <Section title={`Nombre de «${form.getValues('name')}»`} description="Cómo se llama este espacio en el menú y en la web.">
          <Field id="s-name" className="md:max-w-[420px]" label="Nombre" error={errors.name?.message} required>
            {c => <TextInput {...c} autoComplete="off" {...register('name')} />}
          </Field>
        </Section>
      )}
    </FormProvider>
  );
}

type I18nProps = { locales: string[]; activeLocale: string; localeNames: Record<string, string>; defaultLocale: string };
type MediaScope = { restaurantSlug: string; locales: string[]; defaultLocale: string; localeNames: Record<string, string>; activeLocale?: string };

function CoverFields({ i18n, mediaScope }: { i18n: I18nProps; mediaScope: MediaScope }) {
  const draft = useSpaceDraft()!;
  const { setValue, control } = draft.form;
  const heroImageId = useWatch({ control, name: 'hero.imageAssetId' });

  return (
      <Section title={COVER}>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <ImageField
              label="Foto o vídeo de portada"
              hint="Horizontal y de al menos 1600 px de ancho. Un vídeo se ve sin sonido y en bucle."
              scope={mediaScope}
              purpose="hero"
              allowVideo
              assetId={heroImageId || null}
              showDescription
              onChange={asset => setValue('hero.imageAssetId', asset?.id ?? '', { shouldDirty: true })}
            />
            {!heroImageId && <MissingNote>Pon una foto o un vídeo: hace falta para poder publicar.</MissingNote>}
          </div>
          <I18nField className="md:col-span-2" name="hero.title" label="Título" emphasis="inline" recommendedMax={42} required {...i18n} />
          <I18nField className="md:col-span-2" name="hero.subtitle" label="Subtítulo" required {...i18n} />
          <I18nField name="hero.cta" label="Texto del botón" required hint="Por ejemplo, «Llamar» o «Reservar mesa»." {...i18n} />
        </div>
      </Section>
  );
}

function GalleryField({ mediaScope }: { mediaScope: MediaScope }) {
  const draft = useSpaceDraft()!;
  const { setValue, control } = draft.form;
  const gallery = useWatch({ control, name: 'gallery' });
  return (
    <div>
    <ImageListField
      label="Fotos y vídeos de la galería"
      hint={`Al menos ${MIN_GALLERY_ITEMS}. Fotos horizontales o verticales, de al menos 800 px de ancho, y vídeos cortos.`}
      scope={mediaScope}
      purpose="dish"
      allowVideo
      max={CONTENT_LIMITS.galleryItems}
      assetIds={gallery}
      onChange={ids => setValue('gallery', ids, { shouldDirty: true })}
    />
    {(gallery?.length ?? 0) < MIN_GALLERY_ITEMS && <MissingNote>Pon al menos {MIN_GALLERY_ITEMS} fotos o vídeos: hace falta para poder publicar.</MissingNote>}
    </div>
  );
}
