import React, { useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Columns2,
  Eye,
  Heading2,
  Italic,
  List,
  ListOrdered,
  PenLine,
  Quote,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const RISE_TEMPLATE_MARKDOWN = `## R — Rapport
- 

## I — Identify
- 

## S — Solidify
- 

## E — Evaluate
- [ ] Next step confirmed: `;

interface MarkdownPreviewProps {
  markdown: string;
  onToggleCheckboxLine?: (lineIndex: number) => void;
  className?: string;
}

function renderInlineTokens(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={`b-${keyCounter++}`} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={`i-${keyCounter++}`} className="italic text-foreground/90">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`c-${keyCounter++}`}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const [, label, rawHref] = linkMatch;
        const isSafeUrl = /^(https?:\/\/|mailto:|tel:)/i.test(rawHref.trim());
        if (isSafeUrl) {
          tokens.push(
            <a
              key={`a-${keyCounter++}`}
              href={rawHref.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:text-primary/80"
            >
              {label}
            </a>
          );
        } else {
          tokens.push(label);
        }
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export function MarkdownPreview({
  markdown,
  onToggleCheckboxLine,
  className,
}: MarkdownPreviewProps) {
  const lines = markdown.split('\n');

  if (!markdown.trim()) {
    return (
      <div className={cn('text-xs text-muted-foreground italic py-4', className)}>
        Nothing written yet. Switch to Write or insert the R.I.S.E. template to capture structured call notes.
      </div>
    );
  }

  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      elements.push(<hr key={`hr-${i}`} className="my-3 border-border" />);
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4
          key={`h3-${i}`}
          className="mt-3 mb-1 text-xs font-semibold text-foreground"
        >
          {renderInlineTokens(trimmed.slice(4))}
        </h4>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      elements.push(
        <h3
          key={`h2-${i}`}
          className="mt-3.5 mb-1.5 border-b border-border/70 pb-1 text-xs font-semibold tracking-tight text-foreground first:mt-0"
        >
          {renderInlineTokens(trimmed.slice(3))}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      elements.push(
        <h2
          key={`h1-${i}`}
          className="mt-3 mb-1.5 text-sm font-semibold text-foreground first:mt-0"
        >
          {renderInlineTokens(trimmed.slice(2))}
        </h2>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      elements.push(
        <blockquote
          key={`bq-${i}`}
          className="my-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs italic text-muted-foreground"
        >
          {renderInlineTokens(trimmed.slice(2))}
        </blockquote>
      );
      i++;
      continue;
    }

    // Task checklist items (- [ ] or - [x])
    if (/^[-*]\s+\[( |x|X)\]\s+/.test(trimmed)) {
      const taskItems: React.ReactNode[] = [];
      while (i < lines.length && /^[-*]\s+\[( |x|X)\]\s+/.test(lines[i].trim())) {
        const lineIdx = i;
        const t = lines[i].trim();
        const checked = /^[-*]\s+\[(x|X)\]\s+/.test(t);
        const content = t.replace(/^[-*]\s+\[( |x|X)\]\s+/, '');
        taskItems.push(
          <li key={`task-${lineIdx}`} className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              checked={checked}
              disabled={!onToggleCheckboxLine}
              onChange={() => onToggleCheckboxLine?.(lineIdx)}
              className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-primary"
            />
            <span
              className={cn(
                'leading-relaxed',
                checked ? 'line-through text-muted-foreground' : 'text-foreground'
              )}
            >
              {renderInlineTokens(content)}
            </span>
          </li>
        );
        i++;
      }
      elements.push(
        <ul key={`tasks-${i}`} className="my-1.5 space-y-1.5 pl-0.5">
          {taskItems}
        </ul>
      );
      continue;
    }

    // Unordered list items
    if (/^[-*]\s+/.test(trimmed)) {
      const listItems: React.ReactNode[] = [];
      while (
        i < lines.length &&
        /^[-*]\s+/.test(lines[i].trim()) &&
        !/^[-*]\s+\[( |x|X)\]\s+/.test(lines[i].trim())
      ) {
        const content = lines[i].trim().slice(2);
        listItems.push(
          <li key={`ul-${i}`} className="text-xs leading-relaxed text-muted-foreground">
            {renderInlineTokens(content)}
          </li>
        );
        i++;
      }
      elements.push(
        <ul key={`ulist-${i}`} className="my-1.5 list-disc space-y-1 pl-4">
          {listItems}
        </ul>
      );
      continue;
    }

    // Ordered list items
    if (/^\d+\.\s+/.test(trimmed)) {
      const olItems: React.ReactNode[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^\d+\.\s+/, '');
        olItems.push(
          <li key={`ol-${i}`} className="text-xs leading-relaxed text-muted-foreground">
            {renderInlineTokens(content)}
          </li>
        );
        i++;
      }
      elements.push(
        <ol key={`olist-${i}`} className="my-1.5 list-decimal space-y-1 pl-4">
          {olItems}
        </ol>
      );
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="my-1.5 text-xs leading-relaxed text-muted-foreground">
        {renderInlineTokens(trimmed)}
      </p>
    );
    i++;
  }

  return <div className={cn('space-y-0.5', className)}>{elements}</div>;
}

interface RiseMarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function RiseMarkdownEditor({
  value,
  onChange,
  placeholder,
}: RiseMarkdownEditorProps) {
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>('split');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const applyWrap = (prefix: string, suffix = '', fallbackText = 'text') => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${prefix}${fallbackText}${suffix}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || fallbackText;
    const nextValue =
      value.slice(0, start) + prefix + selected + suffix + value.slice(end);
    onChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const applyLinePrefix = (linePrefix: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${value ? '\n' : ''}${linePrefix}`);
      return;
    }
    const start = el.selectionStart;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const nextValue =
      value.slice(0, lineStart) + linePrefix + value.slice(lineStart);
    onChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const pos = start + linePrefix.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const insertRiseSection = (heading: string) => {
    const snippet = `${value.trim() ? '\n\n' : ''}## ${heading}\n- `;
    const next = `${value}${snippet}`;
    onChange(next);
    if (mode === 'preview') setMode('split');
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(next.length, next.length);
      }
    });
  };

  const insertFullTemplate = () => {
    if (!value.trim()) {
      onChange(RISE_TEMPLATE_MARKDOWN);
    } else {
      onChange(`${value.trimEnd()}\n\n${RISE_TEMPLATE_MARKDOWN}`);
    }
    if (mode === 'preview') setMode('split');
  };

  const handleToggleCheckbox = (lineIndex: number) => {
    const lines = value.split('\n');
    const target = lines[lineIndex];
    if (!target) return;
    if (/^(\s*[-*]\s+)\[ \](\s+.*)$/.test(target)) {
      lines[lineIndex] = target.replace(/^(\s*[-*]\s+)\[ \](\s+.*)$/, '$1[x]$2');
    } else if (/^(\s*[-*]\s+)\[(x|X)\](\s+.*)$/.test(target)) {
      lines[lineIndex] = target.replace(/^(\s*[-*]\s+)\[(x|X)\](\s+.*)$/, '$1[ ]$3');
    }
    onChange(lines.join('\n'));
  };

  return (
    <div className="rounded-md border border-border bg-background overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => applyLinePrefix('## ')}
            title="Heading"
            aria-label="Heading"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyWrap('**', '**', 'bold note')}
            title="Bold"
            aria-label="Bold"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyWrap('*', '*', 'italic')}
            title="Italic"
            aria-label="Italic"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyLinePrefix('- ')}
            title="Bullet list"
            aria-label="Bullet list"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyLinePrefix('1. ')}
            title="Numbered list"
            aria-label="Numbered list"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyLinePrefix('- [ ] ')}
            title="Task checkbox"
            aria-label="Task checkbox"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <CheckSquare className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyLinePrefix('> ')}
            title="Quote"
            aria-label="Quote"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Quote className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyWrap('`', '`', 'metric')}
            title="Inline code"
            aria-label="Inline code"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Code className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

          <button
            type="button"
            onClick={insertFullTemplate}
            className="inline-flex h-8 items-center gap-1 rounded border border-border bg-background px-2 text-[11px] font-medium text-foreground hover:bg-muted whitespace-nowrap"
          >
            <Sparkles className="h-3 w-3 text-primary" />
            <span>R.I.S.E. Template</span>
          </button>

          <div className="hidden sm:flex items-center gap-1">
            {(
              [
                ['R', 'R — Rapport'],
                ['I', 'I — Identify'],
                ['S', 'S — Solidify'],
                ['E', 'E — Evaluate'],
              ] as const
            ).map(([short, full]) => (
              <button
                key={short}
                type="button"
                onClick={() => insertRiseSection(full)}
                title={`Insert ${full}`}
                className="inline-flex h-7 min-w-[28px] items-center justify-center rounded border border-border bg-background px-1.5 font-mono text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {short}
              </button>
            ))}
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-0.5 rounded-md bg-muted p-0.5">
          <button
            type="button"
            onClick={() => setMode('write')}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors',
              mode === 'write'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <PenLine className="h-3 w-3" />
            <span>Write</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={cn(
              'hidden sm:inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors',
              mode === 'split'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Columns2 className="h-3 w-3" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors',
              mode === 'preview'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Eye className="h-3 w-3" />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Editor & Live Markdown Preview */}
      <div
        className={cn(
          'grid grid-cols-1',
          mode === 'split' && 'md:grid-cols-2 md:divide-x md:divide-border'
        )}
      >
        {(mode === 'write' || mode === 'split') && (
          <textarea
            ref={textareaRef}
            rows={9}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              placeholder ??
              'Capture structured Markdown notes using ## R — Rapport, ## I — Identify, ## S — Solidify, ## E — Evaluate...'
            }
            className="w-full resize-y bg-background p-3 font-mono text-xs leading-relaxed text-foreground placeholder:font-sans placeholder:text-muted-foreground focus:outline-none"
          />
        )}
        {(mode === 'preview' || mode === 'split') && (
          <div className="min-h-[180px] max-h-[340px] overflow-y-auto bg-card/40 p-3.5">
            <MarkdownPreview
              markdown={value}
              onToggleCheckboxLine={handleToggleCheckbox}
            />
          </div>
        )}
      </div>
    </div>
  );
}
