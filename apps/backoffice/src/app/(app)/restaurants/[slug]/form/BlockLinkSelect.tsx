'use client';

import { useFormContext, useWatch } from 'react-hook-form';
import { Field } from '@/components/ui/Field';
import { FormSelect } from '@/components/ui/inputs';
import { useEditor } from '@/components/site-editor/EditorContext';
import type { FormValues } from './model';

/** Destinos simbólicos (`section:<clave>`, `space:<slug>`): cada web los resuelve a su ancla o ruta. */
export const BLOCK_SECTIONS = [
  { value: 'section:menu', label: 'Carta' },
  { value: 'section:gallery', label: 'Galería' },
  { value: 'section:groups', label: 'Grupos y celebraciones' },
  { value: 'section:faq', label: 'Preguntas frecuentes' },
  { value: 'section:visit', label: 'Visítanos' },
  { value: 'section:about', label: 'Sobre nosotros' },
  { value: 'section:hours', label: 'Horario' }
] as const;

const isSymbolic = (value: string) => /^(section|space):/.test(value);

export function BlockLinkSelect({ index }: { index: number }) {
  const { control, formState: { errors } } = useFormContext<FormValues>();
  const { spaces } = useEditor();
  const name = `homeBlocks.${index}.ctaHref` as const;
  const current = useWatch({ control, name }) ?? '';
  const legacy = current.trim() && !isSymbolic(current) ? current : '';

  return (
    <Field
      id={`homeBlocks-${index}-ctaHref`}
      label="A dónde lleva el botón"
      required
      error={errors.homeBlocks?.[index]?.ctaHref?.message}
      warning={current.trim() ? undefined : 'Elige a dónde lleva: hace falta para poder publicar.'}
      hint="Una parte de tu web. Funciona igual con uno o con varios espacios."
    >
      {fieldControl => (
        <FormSelect {...fieldControl} control={control} name={name} placeholder="Elige una parte de tu web">
          <optgroup label="Secciones de tu web">
            {BLOCK_SECTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </optgroup>
          {spaces.length > 1 && (
            <optgroup label="Espacios">
              {spaces.map(s => (
                <option key={s.id} value={`space:${s.slug}`}>{s.name}{s.visible === false ? ' (oculto)' : ''}</option>
              ))}
            </optgroup>
          )}
          {legacy && (
            <optgroup label="Enlace guardado">
              <option value={legacy}>Enlace actual: {legacy}</option>
            </optgroup>
          )}
        </FormSelect>
      )}
    </Field>
  );
}
