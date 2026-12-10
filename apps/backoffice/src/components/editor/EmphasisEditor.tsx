'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import type { FieldControlProps } from '@/components/ui/Field';
import { docToEmphasis, emphasisToHtml, type EmphasisMode } from '@/lib/forms/emphasis';
import { cn } from '@/lib/utils';

interface Props {
  control: FieldControlProps;
  /** Un área editable no se une a su `<label>`: el nombre va aquí. */
  label: string;
  lang: string;
  mode: EmphasisMode;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  rows?: number;
}

// Las dos marcas no se combinan: el texto guardado (`*x*`, `**x**`) no tiene forma de decir las dos.
const toggleHighlight = (editor: Editor, rich: boolean) => (rich ? editor.chain().focus().unsetBold() : editor.chain().focus()).toggleItalic().run();
const toggleBold = (editor: Editor) => editor.chain().focus().unsetItalic().toggleBold().run();

/** Texto con palabras destacadas: `inline` (títulos) o `rich` (textos largos). Formato en `lib/forms/emphasis`. */
export function EmphasisEditor({ control, label, lang, mode, value, onChange, onBlur, rows = 4 }: Props) {
  const rich = mode === 'rich';
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false, blockquote: false, bulletList: false, orderedList: false, listItem: false,
        code: false, codeBlock: false, horizontalRule: false, strike: false,
        bold: rich ? {} : false, hardBreak: rich ? {} : false
      })
    ],
    content: emphasisToHtml(value ?? '', mode),
    // En el servidor no hay editor: se monta en el navegador (si no, la hidratación no casa).
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id: control.id,
        lang,
        role: 'textbox',
        'aria-multiline': rich ? 'true' : 'false',
        'aria-label': label,
        ...(control['aria-describedby'] ? { 'aria-describedby': control['aria-describedby'] } : {}),
        ...(control['aria-invalid'] ? { 'aria-invalid': 'true' } : {}),
        class: cn(
          'w-full rounded-[7px] px-3.5 text-[16px] leading-[1.55] text-[color:var(--color-ink)] outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--color-accent)] sm:text-[14px]',
          rich ? 'py-2.5' : 'py-[9px] whitespace-nowrap overflow-x-auto [&_p]:inline'
        ),
        style: rich ? `min-height: ${rows * 1.55 + 1.2}em` : ''
      },
      handleKeyDown: (_view, event) => {
        if (!editor) return false;
        const mod = event.metaKey || event.ctrlKey;
        if (mod && event.key.toLowerCase() === 'i') { toggleHighlight(editor, rich); return true; }
        if (mod && event.key.toLowerCase() === 'b') { if (rich) toggleBold(editor); return true; }
        if (!rich && event.key === 'Enter') return true;
        return false;
      }
    },
    onUpdate: ({ editor }) => onChange(docToEmphasis(editor.getJSON(), mode)),
    onBlur: () => onBlur?.()
  });

  useEffect(() => {
    if (editor && (value ?? '') !== docToEmphasis(editor.getJSON(), mode)) editor.commands.setContent(emphasisToHtml(value ?? '', mode), false);
  }, [editor, value, mode]);

  const tools = [
    { name: 'Destacar', hint: 'Destacar las palabras elegidas (⌘I)', active: editor?.isActive('italic') ?? false, run: () => editor && toggleHighlight(editor, rich), sample: <em className="font-semibold text-[color:var(--color-accent-fg)]">Destacar</em> },
    ...(rich ? [{ name: 'Negrita', hint: 'Negrita (⌘B)', active: editor?.isActive('bold') ?? false, run: () => editor && toggleBold(editor), sample: <strong>Negrita</strong> }] : [])
  ];

  return (
    <div
      className={cn(
        'rounded-[8px] border border-[color:var(--color-control)] bg-[color:var(--color-surface)] focus-within:border-[color:var(--color-accent)]',
        control['aria-invalid'] && 'border-[color:var(--color-danger)]',
        rich ? 'flex flex-col' : 'flex flex-row-reverse items-center'
      )}
    >
      <Toolbar
        label={label}
        tools={tools}
        className={rich
          ? 'rounded-t-[7px] border-b border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-1'
          : 'mr-1 border-l border-[color:var(--color-border)] pl-1'}
      />
      <EditorContent
        editor={editor}
        className={cn(
          'min-w-0 flex-1',
          '[&_em]:font-semibold [&_em]:text-[color:var(--color-accent-fg)] [&_strong]:font-bold [&_p+p]:mt-3'
        )}
      />
    </div>
  );
}

function Toolbar({ label, tools, className }: { label: string; tools: { name: string; hint: string; active: boolean; run: () => void; sample: React.ReactNode }[]; className?: string }) {
  return (
    <div role="toolbar" aria-label={`Formato: ${label}`} className={cn('flex flex-shrink-0 gap-1', className)}>
      {tools.map(tool => (
        <button
          key={tool.name}
          type="button"
          title={tool.hint}
          aria-pressed={tool.active}
          // Que el clic no quite el foco del texto (si no, se pierde la selección).
          onMouseDown={e => e.preventDefault()}
          onClick={tool.run}
          className={cn(
            'inline-flex min-h-8 cursor-pointer items-center rounded-[6px] border-0 px-2.5 text-[13px] transition-colors',
            tool.active ? 'bg-[color:var(--color-accent-soft)]' : 'bg-transparent hover:bg-[color:var(--color-surface)]'
          )}
        >
          {tool.sample}
        </button>
      ))}
    </div>
  );
}
