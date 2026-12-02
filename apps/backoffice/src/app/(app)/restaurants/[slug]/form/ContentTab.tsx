'use client';

import { useFormContext, useWatch } from 'react-hook-form';
import { I18nField } from '@/components/editor/I18nField';
import { ItemList } from '@/components/editor/ItemList';
import { FormImageField } from '@/components/media/FormImageField';
import { ImageListField } from '@/components/media/ImageListField';
import { Section } from '@/components/shared/Section';
import { MissingNote } from '@/components/editor/MissingNote';
import { SwitchRow } from '@/components/ui/inputs';
import { newItemId } from '@/lib/forms/rules';
import type { GroupFeatureIcon } from '@hosteleria/api-client';
import { ABOUT, FAQ, HOME_BLOCKS, type FormValues } from './model';
import { MIN_FAQ_ITEMS } from '@/core/site/domain/models/publishRequirements';
import type { TabProps } from './types';
import { useEditor } from '@/components/site-editor/EditorContext';
import { localKindOf, sectionMeta } from '@/components/site-editor/sections';
import { FeatureIconPicker } from './FeatureIconPicker';
import { BlockLinkSelect } from './BlockLinkSelect';
import { FEATURE_ICON_SRC } from './featureIcons';
import { SvgIcon } from '@/components/ui/SvgIcon';
import { CONTENT_LIMITS } from '@/core/shared/domain';

type I18n = Record<string, string> | undefined;
/** Texto de un campo traducible en el idioma principal o, si falta, en el primero que lo tenga. */
const textOf = (value: unknown, locale: string) => { const v = value as I18n; return v?.[locale]?.trim() || Object.values(v ?? {}).find(t => t?.trim()) || ''; };

/** `show`: qué apartado pinta. Cada uno va en su panel, con su selector de idioma. */
export function ContentTab({ show, i18n, mediaScope, localeTabs }: TabProps & { show: 'about' | 'groups' | 'faq' | 'home' }) {
  const { register, control, setValue, formState: { errors } } = useFormContext<FormValues>();
  const aboutImages = useWatch({ control, name: 'about.imageAssetIds' });
  // Mantener en sync con core/site/domain/models/publishRequirements.ts.
  const [groups, faqItems, homeBlocks] = useWatch({ control, name: ['groups', 'faq.items', 'homeBlocks'] });
  const groupsOn = groups?.enabled !== false;
  const emptyI18n = () => Object.fromEntries(i18n.locales.map(code => [code, '']));

  const eyebrowLabel = 'Texto pequeño sobre el título';
  // Restaurante o bar: cambian el nombre de la sección y los ejemplos, no los campos.
  const kind = localKindOf(useEditor().spaces);
  const groupsLabel = sectionMeta('groups', kind).label;
  const examples = kind === 'bar'
    ? { cta: '«Reservar una zona»', feature: '«Cumpleaños» o «Barra libre»', featureTitle: '«Barra libre»', highlight: '«Zona reservada» o «DJ propio»' }
    : { cta: '«Pedir presupuesto»', feature: '«Hasta 40 personas» o «Menú cerrado»', featureTitle: '«Hasta 40 personas»', highlight: '«Sala privada» o «Proyector y pantalla»' };

  return (
    <div>
      {localeTabs}

      <div className="flex flex-col gap-8">
        {show === 'about' && (
          <Section title={ABOUT}>
            <div className="flex flex-col gap-5">
              <I18nField name="about.eyebrow" label={eyebrowLabel} required hint="Una o dos palabras, por ejemplo «Nuestra historia»." {...i18n} />
              <I18nField name="about.title" label="Título" emphasis="inline" required {...i18n} />
              <I18nField name="about.body" label="Texto" required emphasis="rich" rows={8} hint="Deja una línea en blanco para separar párrafos." {...i18n} />
              <ImageListField
                label="Fotos"
                hint="Hasta 3 fotos. La primera es la principal."
                scope={mediaScope}
                purpose="dish"
                max={CONTENT_LIMITS.aboutPhotos}
                assetIds={aboutImages ?? []}
                onChange={ids => setValue('about.imageAssetIds', ids, { shouldDirty: true })}
              />
              {(aboutImages?.length ?? 0) === 0 && <MissingNote>Pon al menos 1 foto: hace falta para poder publicar.</MissingNote>}
            </div>
          </Section>
        )}

        {show === 'groups' && (
          <>
            <SwitchRow
              id="groups-enabled"
              label={`Mostrar «${groupsLabel}» en la web`}
              hint="Desactívalo si el local no organiza grupos ni eventos. Lo escrito se conserva."
              {...register('groups.enabled')}
            />
            <fieldset disabled={!groupsOn} aria-describedby={groupsOn ? undefined : 'groups-off'} className="m-0 min-w-0 border-0 p-0 disabled:opacity-60">
              <legend className="sr-only">{groupsLabel}</legend>
              {!groupsOn && (
                <p id="groups-off" className="m-0 mb-5 rounded-[8px] bg-[color:var(--color-surface-2)] px-3 py-2 text-[13.5px] text-[color:var(--color-ink-soft)]">
                  Desactivado: no se ve en la web.
                </p>
              )}
              <div className="flex flex-col gap-8">
                <Section title={groupsLabel}>
                  <div className="flex flex-col gap-5">
                    <div>
                      <FormImageField name="groups.imageAssetId" label="Foto" scope={mediaScope} purpose="dish" />
                      {groupsOn && !groups?.imageAssetId && <MissingNote>Pon una foto: hace falta para poder publicar.</MissingNote>}
                    </div>
                    <I18nField name="groups.eyebrow" label={eyebrowLabel} hint="Una o dos palabras encima del título." {...i18n} />
                    <I18nField name="groups.title" label="Título" emphasis="inline" required={groupsOn} {...i18n} />
                  </div>
                </Section>

                <Section title="Ventajas con icono" description={`Al menos 1 y hasta ${CONTENT_LIMITS.groupFeatures}, cada una con un icono, un título corto y una frase.`}>
                  <ItemList
                    name="groups.features"
                    itemLabel={i => `Ventaja ${i + 1}`}
                    noun={{ singular: 'ventaja', feminine: true }}
                    summary={(item, locale) => ({
                      title: textOf(item.label, locale),
                      detail: textOf(item.text, locale),
                      icon: FEATURE_ICON_SRC[item.icon as GroupFeatureIcon] && <SvgIcon src={FEATURE_ICON_SRC[item.icon as GroupFeatureIcon]} size={18} tint />
                    })}
                    addLabel="Añadir ventaja"
                    emptyText={`Por ejemplo, ${examples.feature}.`}
                    max={CONTENT_LIMITS.groupFeatures}
                    newItem={() => ({ id: newItemId(), icon: 'users', label: emptyI18n(), text: emptyI18n() })}
                    focusField={i => `groups.features.${i}.label.${i18n.activeLocale}`}
                  >
                    {i => (
                      <div className="flex flex-col gap-5">
                        <I18nField name={`groups.features.${i}.label`} label="Título" required hint={`Dos o tres palabras, por ejemplo ${examples.featureTitle}.`} {...i18n} />
                        <I18nField name={`groups.features.${i}.text`} label="Texto" required multiline rows={2} {...i18n} />
                        <FeatureIconPicker index={i} />
                      </div>
                    )}
                  </ItemList>
                  {groupsOn && (groups?.features?.length ?? 0) === 0 && <MissingNote>Añade al menos 1 ventaja: hace falta para poder publicar.</MissingNote>}
                </Section>

                <Section title="Puntos destacados" description="Al menos 1. Una lista sencilla de frases cortas.">
                  <ItemList
                    name="groups.highlights"
                    itemLabel={i => `Punto destacado ${i + 1}`}
                    noun={{ singular: 'punto destacado' }}
                    summary={(item, locale) => ({ title: textOf(item.text, locale) })}
                    addLabel="Añadir punto"
                    emptyText={`Por ejemplo, ${examples.highlight}.`}
                    max={CONTENT_LIMITS.groupHighlights}
                    newItem={() => ({ id: newItemId(), text: emptyI18n() })}
                    focusField={i => `groups.highlights.${i}.text.${i18n.activeLocale}`}
                  >
                    {i => <I18nField name={`groups.highlights.${i}.text`} label="Texto" required {...i18n} />}
                  </ItemList>
                  {groupsOn && (groups?.highlights?.length ?? 0) === 0 && <MissingNote>Añade al menos 1 punto destacado: hace falta para poder publicar.</MissingNote>}
                </Section>

                <Section title="Botón" description="Va al final de la sección.">
                  <I18nField name="groups.cta" label="Texto del botón" required={groupsOn} hint={`Por ejemplo, ${examples.cta}.`} {...i18n} />
                </Section>
              </div>
            </fieldset>
          </>
        )}

        {show === 'faq' && (
          <>
            <Section title="Encabezado de la sección" description="Lo que se lee encima de las preguntas en la web.">
              <div className="flex flex-col gap-5">
                <I18nField name="faq.eyebrow" label={eyebrowLabel} hint="Por ejemplo, «Preguntas frecuentes»." {...i18n} />
                <I18nField name="faq.title" label="Título" emphasis="inline" required hint="Selecciona palabras y pulsa «Destacar» para resaltarlas en la web." {...i18n} />
              </div>
            </Section>
            <Section title="Preguntas" description={`Al menos ${MIN_FAQ_ITEMS}. Salen en tu web en este orden.`}>
              <ItemList
                name="faq.items"
                itemLabel={i => `Pregunta ${i + 1}`}
                noun={{ singular: 'pregunta', feminine: true }}
                summary={(item, locale) => ({ title: textOf(item.question, locale), detail: textOf(item.answer, locale) })}
                addLabel="Añadir pregunta"
                emptyText="Por ejemplo, «¿Tenéis opciones sin gluten?»."
                max={CONTENT_LIMITS.faqItems}
                newItem={() => ({ id: newItemId(), question: emptyI18n(), answer: emptyI18n() })}
                focusField={i => `faq.items.${i}.question.${i18n.activeLocale}`}
              >
                {i => (
                  <div className="flex flex-col gap-5">
                    <I18nField name={`faq.items.${i}.question`} label="Pregunta" required {...i18n} />
                    <I18nField name={`faq.items.${i}.answer`} label="Respuesta" multiline rows={4} required {...i18n} />
                  </div>
                )}
              </ItemList>
              {(faqItems?.length ?? 0) < MIN_FAQ_ITEMS && <MissingNote>Añade al menos {MIN_FAQ_ITEMS} preguntas: hace falta para poder publicar.</MissingNote>}
            </Section>
          </>
        )}

        {show === 'home' && (
          <Section title={HOME_BLOCKS} description="Tarjetas con foto, texto y botón que llevan a una parte de tu web. Al menos 1, con todos sus datos.">
            <ItemList
              name="homeBlocks"
              itemLabel={i => `Bloque ${i + 1}`}
              noun={{ singular: 'bloque' }}
              summary={(item, locale) => ({ title: textOf(item.title, locale), detail: textOf(item.text, locale) })}
              addLabel="Añadir bloque"
              emptyText="Tarjetas con foto, texto y botón que llevan a una parte de tu web."
              max={CONTENT_LIMITS.homeBlocks}
              newItem={() => ({ id: newItemId(), title: emptyI18n(), text: emptyI18n(), imageAssetId: '', ctaText: emptyI18n(), ctaHref: '' })}
              focusField={i => `homeBlocks.${i}.title.${i18n.activeLocale}`}
            >
              {i => (
                <div className="flex flex-col gap-5">
                  <div>
                    <FormImageField name={`homeBlocks.${i}.imageAssetId`} label="Foto" scope={mediaScope} purpose="dish" />
                    {!homeBlocks?.[i]?.imageAssetId && <MissingNote>Pon una foto: hace falta para poder publicar.</MissingNote>}
                  </div>
                  <I18nField name={`homeBlocks.${i}.title`} label="Título" emphasis="inline" required {...i18n} />
                  <I18nField name={`homeBlocks.${i}.text`} label="Texto" required emphasis="rich" rows={2} hint="Una o dos frases." {...i18n} />
                  <I18nField name={`homeBlocks.${i}.ctaText`} label="Texto del botón" required {...i18n} />
                  <BlockLinkSelect index={i} />
                </div>
              )}
            </ItemList>
            {(homeBlocks?.length ?? 0) === 0 && <MissingNote>Añade al menos 1 bloque: hace falta para poder publicar.</MissingNote>}
          </Section>
        )}
      </div>
    </div>
  );
}
