"use client";
import {useEnglish,useText} from "@/components/language";
import {useEffect,useRef,useState} from 'react';
import {ArrowUpLeft,Search,X} from 'lucide-react';

// Lightweight client-side cache so retyping/backspacing feels instant (0ms)
const CLIENT_SUGGEST_CACHE = new Map<string, string[]>();

export function SearchEntry({
  value,
  change,
  run,
  disabled,
  busy,
  home,
}: {
  value: string;
  change: (text: string) => void;
  run: (queryOverride?: string) => void;
  disabled: boolean;
  busy: boolean;
  home: boolean;
  onPickPart?: (part: string, category: string) => void;
}) {
  const t = useText(), en = useEnglish();
  const input = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(-1);
  const [items, setItems] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const trimmed = value.trim();
    if (!editing || disabled || trimmed.length < 2 || value.length > 120) return;
    const key = `${en ? '1' : '0'}:${trimmed.toLowerCase()}`;
    if (CLIENT_SUGGEST_CACHE.has(key)) return;
    const ac = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch('/api/suggest', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ q: value, language: en ? 'en' : 'ar' }),
          signal: ac.signal,
        });
        if (!r.ok) return;
        const data = await r.json();
        if (!ac.signal.aborted && Array.isArray(data.items)) {
          if (CLIENT_SUGGEST_CACHE.size > 150) CLIENT_SUGGEST_CACHE.clear();
          CLIENT_SUGGEST_CACHE.set(key, data.items);
          setItems(data.items);
        }
      } catch {
        /* Suggestions are optional. The form remains usable. */
      }
    }, 80);
    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [editing, value, disabled, en]);

  function close() {
    setEditing(false);
    setItems([]);
    setActive(-1);
  }

  function clear() {
    change('');
    close();
    input.current?.focus();
  }

  // 1-click smart select: immediately runs the chosen suggestion (or opens Layer-2 if it's a bare part!)
  function pickSuggestion(text: string) {
    change(text);
    close();
    run(text);
  }

  const open = editing && !disabled && items.length > 0;

  return (
    <form
      className="relative z-20"
      onSubmit={e => {
        e.preventDefault();
        if (open && active >= 0) {
          pickSuggestion(items[active]);
          return;
        }
        close();
        run();
      }}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <div
        className={`cb-search flex gap-2 rounded-[26px] border border-[#c6dcd8] bg-white p-2 shadow-sm transition focus-within:border-[#103f39] focus-within:shadow-md sm:flex-row sm:items-center ${
          home ? 'flex-col' : 'flex-row items-center'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3 px-3">
          <Search aria-hidden="true" size={22} className="shrink-0 text-teal-800" />
          <input
            ref={input}
            dir={value ? 'auto' : en ? 'ltr' : 'rtl'}
            aria-label={t('البحث عن قطعة')}
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            aria-controls={open ? 'search-choices' : undefined}
            aria-activedescendant={open && active >= 0 ? 'suggest-' + active : undefined}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Escape') close();
              if (!open || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
              e.preventDefault();
              setActive((active + (e.key === 'ArrowDown' ? 1 : active < 0 ? 0 : -1) + items.length) % items.length);
            }}
            value={value}
            onChange={e => {
              const nextVal = e.target.value;
              change(nextVal);
              setActive(-1);
              const cacheKey = `${en ? '1' : '0'}:${nextVal.trim().toLowerCase()}`;
              setItems(CLIENT_SUGGEST_CACHE.get(cacheKey) ?? []);
              setEditing(true);
            }}
            maxLength={500}
            placeholder={
              en
                ? 'e.g. Elantra oil filter, squeaky brakes, VW ID.4 cable, or part/VIN...'
                : 'اكتب اسم القطعة وعربيتك، أو المشكلة، أو رقم القطعة...'
            }
            autoComplete="off"
            className="h-14 w-full min-w-0 bg-transparent text-base text-slate-950 outline-none placeholder:text-slate-400 sm:text-lg"
          />
          {value && (
            <button
              type="button"
              aria-label={t('مسح البحث')}
              disabled={busy}
              className="rounded-full bg-slate-100 p-1.5 text-slate-500 transition hover:bg-slate-200"
              onClick={clear}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={!value.trim() || disabled}
          className={`h-12 shrink-0 rounded-[18px] bg-[#103f39] font-extrabold text-white transition hover:bg-teal-800 active:scale-[.98] disabled:opacity-75 sm:h-14 sm:px-9 ${
            home ? 'px-9' : 'px-5'
          }`}
        >
          {busy ? t('جاري البحث…') : t('ابحث')}
        </button>
      </div>

      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xl">
          <ul id="search-choices" role="listbox" aria-label={t('اقتراحات البحث')}>
            {items.map((item, i) => (
              <li
                key={item}
                id={'suggest-' + i}
                role="option"
                aria-selected={i === active}
                onMouseDown={e => e.preventDefault()}
                onClick={() => pickSuggestion(item)}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-teal-50/70 aria-selected:bg-teal-50 aria-selected:text-teal-950"
              >
                <Search aria-hidden size={15} className="shrink-0 text-teal-700" />
                <bdi className="flex-1 break-words">{item}</bdi>
                <ArrowUpLeft size={15} className="shrink-0 text-slate-400" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
