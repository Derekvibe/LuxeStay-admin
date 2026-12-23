'use client';

import { useId, useMemo, useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ComboOption {
  value: string;
  label: string;
  /** Small text on the right, e.g. "Capital" or "NGN". */
  hint?: string;
}

/** Letters and digits only, lower case, no accents: "ado-ekiti", "ADO EKITI" and "Ado Ekiti" are the same. */
const fold = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const MAX_SHOWN = 60;

/**
 * A text box with a list under it: type to narrow the list (capitals,
 * spaces and dashes don't matter), or open it and pick. With `allowCustom`,
 * whatever is typed is kept even if it isn't in the list.
 */
export function Combobox({
  id,
  value,
  onChange,
  options,
  placeholder,
  allowCustom = false,
  disabled,
  required,
  loading,
  emptyText = 'No matches',
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: ComboOption[];
  placeholder?: string;
  allowCustom?: boolean;
  disabled?: boolean;
  required?: boolean;
  loading?: boolean;
  emptyText?: string;
  className?: string;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const listId = `${inputId}-list`;
  const [open, setOpen] = useState(false);
  /** What's being typed; null while not typing (the box then shows the chosen option). */
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const selected = options.find((o) => o.value === value);
  const shown = query ?? selected?.label ?? value;

  const matches = useMemo(() => {
    const q = fold(query ?? '');
    if (!q) return options.slice(0, MAX_SHOWN);
    const starts = options.filter((o) => fold(o.label).startsWith(q));
    const contains = options.filter((o) => !fold(o.label).startsWith(q) && fold(o.label).includes(q));
    return [...starts, ...contains].slice(0, MAX_SHOWN);
  }, [options, query]);

  const choose = (o: ComboOption) => {
    onChange(o.value);
    setQuery(null);
    setOpen(false);
  };

  /** Leaving the box: an exact match is picked; otherwise typed text is kept (allowCustom) or dropped. */
  const commit = () => {
    if (query === null) return setOpen(false);
    const typed = query.trim();
    const exact = options.find((o) => fold(o.label) === fold(typed));
    if (exact) onChange(exact.value);
    else if (allowCustom || !typed) onChange(typed);
    setQuery(null);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(matches.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (matches[active]) choose(matches[active]);
      else commit();
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setQuery(null);
      setOpen(false);
    }
  };

  const activeId = open && matches[active] ? `${listId}-${active}` : undefined;

  return (
    <div className={cn('relative', className)}>
      <input
        id={inputId}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        autoComplete="off"
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        value={shown}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className="flex h-10 w-full rounded-md border border-input bg-background py-2 pl-3 pr-9 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      />
      <ChevronsUpDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      {open && !disabled && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-popover p-1 text-sm text-popover-foreground shadow-md"
        >
          {loading ? (
            <li className="px-3 py-2 text-muted-foreground">Loading…</li>
          ) : matches.length === 0 ? (
            <li className="px-3 py-2 text-muted-foreground">
              {allowCustom && query?.trim() ? <>Use “{query.trim()}”</> : emptyText}
            </li>
          ) : (
            matches.map((o, i) => (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.value === value}
                // Keep focus in the box so the click lands before blur commits.
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(o);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5',
                  i === active && 'bg-accent text-accent-foreground',
                )}
              >
                <Check className={cn('h-4 w-4 shrink-0', o.value === value ? 'opacity-100' : 'opacity-0')} aria-hidden />
                <span className="flex-1 truncate">{o.label}</span>
                {o.hint && <span className="text-xs text-muted-foreground">{o.hint}</span>}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
