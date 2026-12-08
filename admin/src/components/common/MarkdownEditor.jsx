import {
  Bold,
  CheckSquare,
  Code,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  RemoveFormatting,
  Strikethrough,
  Type,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '../../lib/utils.js';
import { remarkFontSize } from './remarkFontSize.js';

const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48];

function getLineBounds(text, pos) {
  const start = text.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  const nextNl = text.indexOf('\n', pos);
  const end = nextNl === -1 ? text.length : nextNl;
  return { start, end, text: text.slice(start, end) };
}

function findEnclosingRange(line, relStart, relEnd, open, close = open) {
  // Case 1: user selected the markers themselves, e.g. "**bold**"
  const sel = line.slice(relStart, relEnd);
  if (sel.startsWith(open) && sel.endsWith(close) && sel.length >= open.length + close.length) {
    return { openIdx: relStart, closeIdx: relEnd - close.length };
  }

  // Case 2: markers sit immediately outside selection, e.g. **|bold|**
  if (
    relStart >= open.length &&
    line.slice(relStart - open.length, relStart) === open &&
    line.slice(relEnd, relEnd + close.length) === close
  ) {
    return { openIdx: relStart - open.length, closeIdx: relEnd };
  }

  // Case 3: cursor or selection is inside an open..close pair on the same line
  let idx = 0;
  while (idx < line.length) {
    const o = line.indexOf(open, idx);
    if (o === -1 || o >= relStart) break;
    const c = line.indexOf(close, o + open.length);
    if (c === -1) break;
    if (c >= relEnd) {
      return { openIdx: o, closeIdx: c };
    }
    idx = c + close.length;
  }
  return null;
}

function isInsideLink(line, relStart, relEnd) {
  const regex = /\[[^\]]*\]\([^)]*\)/g;
  let match;
  while ((match = regex.exec(line)) !== null) {
    const mStart = match.index;
    const mEnd = mStart + match[0].length;
    if (relStart >= mStart && relEnd <= mEnd) return true;
  }
  return false;
}

function findEnclosingFontSize(line, relStart, relEnd) {
  const regex = /\[size=(\d{1,3})px\]([\s\S]*?)\[\/size\]/g;
  let match;
  while ((match = regex.exec(line)) !== null) {
    const mStart = match.index;
    const openLen = `[size=${match[1]}px]`.length;
    const closeIdx = mStart + match[0].length - '[/size]'.length;
    const mEnd = mStart + match[0].length;
    if (relStart >= mStart && relEnd <= mEnd) {
      return { px: Number(match[1]), openIdx: mStart, openLen, closeIdx };
    }
  }
  return null;
}

function detectActiveFormats(value, selStart, selEnd) {
  const active = new Set();
  if (!value) {
    active.add('normal');
    return { active, fontSize: null };
  }

  const { start: lineStart, text: line } = getLineBounds(value, selStart);
  const relStart = Math.max(0, selStart - lineStart);
  const relEnd = Math.max(relStart, Math.min(line.length, selEnd - lineStart));

  if (/^###\s/.test(line)) active.add('h3');
  else if (/^##\s/.test(line)) active.add('h2');
  else if (/^#\s/.test(line)) active.add('h1');
  else active.add('normal');

  if (/^>\s/.test(line)) active.add('quote');
  if (/^- \[[ xX]\]\s/.test(line)) active.add('task');
  else if (/^[-*]\s/.test(line)) active.add('ul');
  if (/^\d+\.\s/.test(line)) active.add('ol');

  if (findEnclosingRange(line, relStart, relEnd, '**')) active.add('bold');

  // Check italic (_..._ or single *...* not part of **)
  const hasUnderscoreItalic = Boolean(findEnclosingRange(line, relStart, relEnd, '_'));
  let hasStarItalic = false;
  const starRange = findEnclosingRange(line, relStart, relEnd, '*');
  if (starRange) {
    const beforeChar = line[starRange.openIdx - 1];
    const afterChar = line[starRange.openIdx + 1];
    if (beforeChar !== '*' && afterChar !== '*') hasStarItalic = true;
  }
  if (hasUnderscoreItalic || hasStarItalic) active.add('italic');

  if (findEnclosingRange(line, relStart, relEnd, '~~')) active.add('strike');
  if (findEnclosingRange(line, relStart, relEnd, '`')) active.add('code');
  if (isInsideLink(line, relStart, relEnd)) active.add('link');

  const fontMatch = findEnclosingFontSize(line, relStart, relEnd);
  return { active, fontSize: fontMatch?.px ?? null };
}

const FORMAT_LABELS = {
  h1: 'H1',
  h2: 'H2',
  h3: 'H3',
  bold: 'Bold',
  italic: 'Italic',
  strike: 'Strikethrough',
  code: 'Code',
  quote: 'Quote',
  ul: 'Bullet list',
  ol: 'Numbered list',
  task: 'Checklist',
  link: 'Link',
};

function ToolbarButton({ label, active, pulseKey, disabled, onClick, icon: Icon }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative grid size-8 place-items-center rounded-md transition-all disabled:pointer-events-none disabled:opacity-40',
        active
          ? 'bg-accent/20 text-accent ring-1 ring-accent/50 shadow-xs'
          : 'text-muted hover:bg-surface-2 hover:text-ink',
      )}
    >
      <Icon className={cn('size-4', active && 'animate-pulse')} key={active ? `${label}-${pulseKey}` : label} />
      {active && (
        <span
          aria-hidden
          className="absolute top-1 right-1 size-1.5 rounded-full bg-accent animate-ping"
          style={{ animationDuration: '1.6s' }}
        />
      )}
    </button>
  );
}

export function MarkdownEditor({ value = '', onChange, rows = 12, ...props }) {
  const area = useRef(null);
  const [preview, setPreview] = useState(false);
  const [active, setActive] = useState(() => new Set(['normal']));
  const [activeFontSize, setActiveFontSize] = useState(null);
  const [pulseKey, setPulseKey] = useState(0);

  const syncSelection = useCallback(
    (nextText = value) => {
      const el = area.current;
      if (!el) return;
      const detected = detectActiveFormats(nextText, el.selectionStart ?? 0, el.selectionEnd ?? 0);
      setActive(detected.active);
      setActiveFontSize(detected.fontSize);
      setPulseKey((k) => k + 1);
    },
    [value],
  );

  useEffect(() => {
    if (!preview) syncSelection(value);
  }, [value, preview, syncSelection]);

  function updateText(nextText, nextStart, nextEnd = nextStart) {
    onChange(nextText);
    requestAnimationFrame(() => {
      const el = area.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextStart, nextEnd);
      syncSelection(nextText);
    });
  }

  function toggleInline(open, close = open, placeholder = 'text') {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const { start: lineStart, text: line } = getLineBounds(value, start);
    const relStart = start - lineStart;
    const relEnd = Math.min(line.length, end - lineStart);

    const existing = findEnclosingRange(line, relStart, relEnd, open, close);
    if (existing) {
      // Unwrap formatting
      const absOpen = lineStart + existing.openIdx;
      const absClose = lineStart + existing.closeIdx;
      const inner = value.slice(absOpen + open.length, absClose);
      const next = value.slice(0, absOpen) + inner + value.slice(absClose + close.length);
      updateText(next, absOpen, absOpen + inner.length);
      return;
    }

    const selected = value.slice(start, end) || placeholder;
    const next = `${value.slice(0, start)}${open}${selected}${close}${value.slice(end)}`;
    updateText(next, start + open.length, start + open.length + selected.length);
  }

  function applyFontSize(px) {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const { start: lineStart, text: line } = getLineBounds(value, start);
    const relStart = start - lineStart;
    const relEnd = Math.min(line.length, end - lineStart);
    const existing = findEnclosingFontSize(line, relStart, relEnd);

    if (!px) {
      if (!existing) return;
      const absOpen = lineStart + existing.openIdx;
      const absClose = lineStart + existing.closeIdx;
      const inner = value.slice(absOpen + existing.openLen, absClose);
      const next = value.slice(0, absOpen) + inner + value.slice(absClose + '[/size]'.length);
      updateText(next, absOpen, absOpen + inner.length);
      return;
    }

    const clamped = Math.min(72, Math.max(10, Number(px)));
    const open = `[size=${clamped}px]`;
    const close = '[/size]';

    if (existing) {
      const absOpen = lineStart + existing.openIdx;
      const absClose = lineStart + existing.closeIdx;
      const inner = value.slice(absOpen + existing.openLen, absClose);
      const next = value.slice(0, absOpen) + open + inner + close + value.slice(absClose + close.length);
      updateText(next, absOpen + open.length, absOpen + open.length + inner.length);
      return;
    }

    const selected = value.slice(start, end) || 'sized text';
    const next = `${value.slice(0, start)}${open}${selected}${close}${value.slice(end)}`;
    updateText(next, start + open.length, start + open.length + selected.length);
  }

  function setHeading(prefix) {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const { start: lineStart, end: lineEnd, text: line } = getLineBounds(value, start);
    const stripped = line.replace(/^#{1,6}\s+/, '');
    const alreadySame = prefix && line.startsWith(prefix);
    const nextLine = alreadySame ? stripped : `${prefix}${stripped}`;
    const diff = nextLine.length - line.length;
    const next = value.slice(0, lineStart) + nextLine + value.slice(lineEnd);
    const nextCursor = Math.max(lineStart, start + diff);
    updateText(next, nextCursor, Math.max(nextCursor, end + diff));
  }

  function toggleLinePrefix(prefix, matchRegex) {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const { start: lineStart, end: lineEnd, text: line } = getLineBounds(value, start);

    let nextLine;
    if (matchRegex.test(line)) {
      nextLine = line.replace(matchRegex, '');
    } else {
      const cleaned = line.replace(/^(?:>\s+|- \[[ xX]\]\s+|[-*]\s+|\d+\.\s+)/, '');
      nextLine = `${prefix}${cleaned}`;
    }
    const diff = nextLine.length - line.length;
    const next = value.slice(0, lineStart) + nextLine + value.slice(lineEnd);
    const nextCursor = Math.max(lineStart, start + diff);
    updateText(next, nextCursor, Math.max(nextCursor, end + diff));
  }

  function insertLink() {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || 'link text';
    const next = `${value.slice(0, start)}[${selected}](https://)${value.slice(end)}`;
    const urlStart = start + selected.length + 3;
    updateText(next, urlStart, urlStart + 8);
  }

  function insertCodeBlock() {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || 'code here';
    const prefix = start > 0 && value[start - 1] !== '\n' ? '\n' : '';
    const snippet = `${prefix}\`\`\`\n${selected}\n\`\`\`\n`;
    const next = `${value.slice(0, start)}${snippet}${value.slice(end)}`;
    const codeStart = start + prefix.length + 4;
    updateText(next, codeStart, codeStart + selected.length);
  }

  function insertDivider() {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const prefix = start > 0 && value[start - 1] !== '\n' ? '\n' : '';
    const snippet = `${prefix}\n---\n\n`;
    const next = `${value.slice(0, start)}${snippet}${value.slice(end)}`;
    const cursor = start + snippet.length;
    updateText(next, cursor, cursor);
  }

  function clearFormatting() {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) {
      const { start: lineStart, end: lineEnd, text: line } = getLineBounds(value, start);
      const cleaned = line
        .replace(/^(?:#{1,6}\s+|>\s+|- \[[ xX]\]\s+|[-*]\s+|\d+\.\s+)/, '')
        .replace(/\[size=\d{1,3}px\]|\[\/size\]/g, '')
        .replace(/(\*\*|__|~~|`)/g, '');
      const next = value.slice(0, lineStart) + cleaned + value.slice(lineEnd);
      updateText(next, lineStart, lineStart + cleaned.length);
      return;
    }
    const selected = value.slice(start, end);
    const cleaned = selected
      .replace(/^(?:#{1,6}\s+|>\s+|- \[[ xX]\]\s+|[-*]\s+|\d+\.\s+)/gm, '')
      .replace(/\[size=\d{1,3}px\]|\[\/size\]/g, '')
      .replace(/(\*\*|__|~~|`)/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    const next = value.slice(0, start) + cleaned + value.slice(end);
    updateText(next, start, start + cleaned.length);
  }

  function handleKeyDown(event) {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === 'b') {
      event.preventDefault();
      toggleInline('**', '**', 'bold text');
    } else if (key === 'i') {
      event.preventDefault();
      toggleInline('_', '_', 'italic text');
    } else if (key === 'k') {
      event.preventDefault();
      insertLink();
    }
  }

  const activeNames = [
    ...(activeFontSize ? [`${activeFontSize}px`] : []),
    ...[...active].filter((k) => k !== 'normal' && FORMAT_LABELS[k]).map((k) => FORMAT_LABELS[k]),
  ];
  const sizeOptions = activeFontSize && !FONT_SIZES.includes(activeFontSize)
    ? [...FONT_SIZES, activeFontSize].sort((a, b) => a - b)
    : FONT_SIZES;
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <div className="overflow-hidden rounded-lg border focus-within:border-accent">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface-2/60 px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-0.5">
          {/* Font size in px */}
          <div
            className={cn(
              'relative mr-1 flex items-center rounded-md border transition-all',
              activeFontSize
                ? 'border-accent/60 bg-accent/15 text-accent ring-1 ring-accent/40'
                : 'border-line bg-surface text-muted',
            )}
            title="Text size (px)"
          >
            <button
              type="button"
              disabled={preview}
              aria-label="Decrease font size"
              onClick={() => applyFontSize((activeFontSize ?? 16) - 2)}
              className="px-1.5 py-1 text-2xs font-bold hover:text-ink disabled:opacity-40"
            >
              A-
            </button>
            <select
              aria-label="Font size in pixels"
              disabled={preview}
              value={activeFontSize ?? ''}
              onChange={(event) => applyFontSize(event.target.value ? Number(event.target.value) : null)}
              className={cn(
                'h-7 cursor-pointer bg-transparent pr-1 text-xs font-medium outline-none disabled:opacity-40',
                activeFontSize && 'animate-pulse text-accent',
              )}
              key={activeFontSize ? `size-${activeFontSize}-${pulseKey}` : 'size-default'}
            >
              <option value="">Size</option>
              {sizeOptions.map((px) => (
                <option key={px} value={px}>
                  {px}px
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={preview}
              aria-label="Increase font size"
              onClick={() => applyFontSize((activeFontSize ?? 16) + 2)}
              className="px-1.5 py-1 text-2xs font-bold hover:text-ink disabled:opacity-40"
            >
              A+
            </button>
          </div>

          {/* Font size / headings */}
          <ToolbarButton label="Normal text" icon={Type} active={active.has('normal')} pulseKey={pulseKey} disabled={preview} onClick={() => setHeading('')} />
          <ToolbarButton label="Large heading (H1)" icon={Heading1} active={active.has('h1')} pulseKey={pulseKey} disabled={preview} onClick={() => setHeading('# ')} />
          <ToolbarButton label="Medium heading (H2)" icon={Heading2} active={active.has('h2')} pulseKey={pulseKey} disabled={preview} onClick={() => setHeading('## ')} />
          <ToolbarButton label="Small heading (H3)" icon={Heading3} active={active.has('h3')} pulseKey={pulseKey} disabled={preview} onClick={() => setHeading('### ')} />

          <span aria-hidden className="mx-1 h-5 w-px bg-line" />

          {/* Inline styles */}
          <ToolbarButton label="Bold (Ctrl+B)" icon={Bold} active={active.has('bold')} pulseKey={pulseKey} disabled={preview} onClick={() => toggleInline('**', '**', 'bold text')} />
          <ToolbarButton label="Italic (Ctrl+I)" icon={Italic} active={active.has('italic')} pulseKey={pulseKey} disabled={preview} onClick={() => toggleInline('_', '_', 'italic text')} />
          <ToolbarButton label="Strikethrough" icon={Strikethrough} active={active.has('strike')} pulseKey={pulseKey} disabled={preview} onClick={() => toggleInline('~~', '~~', 'text')} />
          <ToolbarButton label="Inline code" icon={Code} active={active.has('code')} pulseKey={pulseKey} disabled={preview} onClick={() => toggleInline('`', '`', 'code')} />

          <span aria-hidden className="mx-1 h-5 w-px bg-line" />

          {/* Lists & blocks */}
          <ToolbarButton label="Bullet list" icon={List} active={active.has('ul')} pulseKey={pulseKey} disabled={preview} onClick={() => toggleLinePrefix('- ', /^[-*]\s+/)} />
          <ToolbarButton label="Numbered list" icon={ListOrdered} active={active.has('ol')} pulseKey={pulseKey} disabled={preview} onClick={() => toggleLinePrefix('1. ', /^\d+\.\s+/)} />
          <ToolbarButton label="Checklist" icon={CheckSquare} active={active.has('task')} pulseKey={pulseKey} disabled={preview} onClick={() => toggleLinePrefix('- [ ] ', /^- \[[ xX]\]\s+/)} />
          <ToolbarButton label="Quote" icon={Quote} active={active.has('quote')} pulseKey={pulseKey} disabled={preview} onClick={() => toggleLinePrefix('> ', /^>\s+/)} />

          <span aria-hidden className="mx-1 h-5 w-px bg-line" />

          {/* Links & extras */}
          <ToolbarButton label="Link (Ctrl+K)" icon={Link2} active={active.has('link')} pulseKey={pulseKey} disabled={preview} onClick={insertLink} />
          <ToolbarButton label="Code block" icon={FileCode2} active={false} pulseKey={pulseKey} disabled={preview} onClick={insertCodeBlock} />
          <ToolbarButton label="Divider line" icon={Minus} active={false} pulseKey={pulseKey} disabled={preview} onClick={insertDivider} />
          <ToolbarButton label="Clear formatting" icon={RemoveFormatting} active={false} pulseKey={pulseKey} disabled={preview} onClick={clearFormatting} />
        </div>

        <div className="flex gap-1 text-xs font-medium">
          {['Write', 'Preview'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setPreview(tab === 'Preview')}
              className={cn('rounded px-2.5 py-1 transition-colors', preview === (tab === 'Preview') ? 'bg-surface shadow-sm text-ink' : 'text-muted hover:text-ink')}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {preview ? (
        <div className="markdown min-h-48 bg-surface px-4 py-3">
          {value ? (
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkFontSize]}>{value}</ReactMarkdown>
          ) : (
            <p className="text-muted">Nothing to preview yet.</p>
          )}
        </div>
      ) : (
        <textarea
          {...props}
          ref={area}
          rows={rows}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onSelect={() => syncSelection()}
          onKeyUp={() => syncSelection()}
          onMouseUp={() => syncSelection()}
          onFocus={() => syncSelection()}
          onKeyDown={handleKeyDown}
          className="block w-full resize-y bg-surface px-3.5 py-2.5 font-mono text-sm leading-relaxed outline-none"
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-surface-2/40 px-3 py-1.5 text-2xs text-muted">
        <span>
          {activeNames.length > 0 ? (
            <>
              Active: <span className="font-medium text-accent">{activeNames.join(' · ')}</span>
            </>
          ) : (
            'Normal text · Select text or move cursor to see active formatting'
          )}
        </span>
        <span className="tabular-nums">
          {words} {words === 1 ? 'word' : 'words'} · {value.length} chars
        </span>
      </div>
    </div>
  );
}
