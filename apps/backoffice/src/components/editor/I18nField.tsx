'use client';

import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { MarkdownEditor } from './MarkdownEditor';
import { EmphasisEditor } from './EmphasisEditor';
import { stripEmphasis, type EmphasisMode } from '@/lib/forms/emphasis';
import { Field } from '@/components/ui/Field';
import { TextArea, TextInput } from '@/components/ui/inputs';
import { missingLocales } from '@/lib/forms/translations';

interface Props {
  /** Ruta del objeto i18n en el formulario, p. ej. `hero.title`. */
  name: string;
  label: string;
  hint?: string;
  locales: string[];
  activeLocale: string;
  localeNames: Record<string, string>;
  /** Idioma principal: su texto se enseña debajo, en pequeño, al traducir a los demás. */
  defaultLocale?: string;
  multiline?: boolean;
  /** Editor con formato (negrita, títulos, listas con sangría); guarda Markdown. */
  richText?: boolean;
  emphasis?: EmphasisMode;
  /** Alto inicial del campo de varias líneas. */
  rows?: number;
  /** Longitud recomendada: muestra contador, no bloquea. */
  recommendedMax?: number;
  /** Error a mostrar y en qué idioma: solo el control de ese idioma lo enseña. */
  error?: string;
  errorFor?: string;
  /** Necesario para publicar (asterisco y aviso); no impide guardar. */
  required?: boolean;
  className?: string;
}

/**
 * Un control por idioma; solo se ve el del idioma activo. Los demás siguen
 * montados (ocultos) para que el formulario conserve y valide sus valores.
 */
export function I18nField({ name, label, hint, locales, activeLocale, localeNames, defaultLocale, multiline, richText, emphasis, rows, recommendedMax, error, errorFor, required, className }: Props) {
  const { register, control: control_ } = useFormContext();
  const values = (useWatch({ control: control_, name }) ?? {}) as Record<string, string>;
  const missing = missingLocales(values, locales);

  return (
    <div className={className}>
      {locales.map(code => {
        const id = `${name.replace(/\./g, '-')}-${code}`;
        const length = stripEmphasis(values[code] ?? '').length;
        return (
          <div key={code} hidden={code !== activeLocale}>
            <Field
              id={id}
              label={label}
              labelSuffix={localeNames[code] ?? code}
              hint={hint}
              // Mientras se escribe en el idioma principal no se avisa: la traducción se pide en su pestaña.
              required={required && code === defaultLocale}
              warning={
                required && code === defaultLocale && !values[code]?.trim()
                  ? 'Hace falta para poder publicar.'
                  : code !== defaultLocale && missing.includes(code) ? `Falta en ${(localeNames[code] ?? code).toLowerCase()}.` : undefined
              }
              error={code === errorFor ? error : undefined}
              count={recommendedMax ? { value: length, max: recommendedMax } : undefined}
            >
              {control =>
                emphasis ? (
                  <Controller
                    control={control_}
                    name={`${name}.${code}`}
                    render={({ field }) => (
                      <EmphasisEditor
                        control={control}
                        label={`${label} (${localeNames[code] ?? code})`}
                        lang={code}
                        mode={emphasis}
                        rows={rows}
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    )}
                  />
                ) : richText ? (
                  <Controller
                    control={control_}
                    name={`${name}.${code}`}
                    render={({ field }) => (
                      <MarkdownEditor
                        control={control}
                        label={`${label} (${localeNames[code] ?? code})`}
                        lang={code}
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    )}
                  />
                ) : multiline ? (
                  <TextArea lang={code} rows={rows} {...control} {...register(`${name}.${code}`)} />
                ) : (
                  <TextInput lang={code} {...control} {...register(`${name}.${code}`)} />
                )
              }
            </Field>
          </div>
        );
      })}
    </div>
  );
}

