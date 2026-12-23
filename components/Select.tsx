'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

type Value = number | string;

/** A select drawn by the app, because each browser draws its own differently. Works inside a form through `name`. */
export function Select({ label, name, value, options, onChange, wide }: {
  label: string; name: string; value: Value; options: [Value, string][]; onChange?: (value: Value) => void; wide?: boolean;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [chosen, setChosen] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const index = Math.max(0, options.findIndex(([v]) => v === chosen));

  const show = () => { setActive(index); setOpen(true); };
  const pick = (i: number) => {
    setOpen(false);
    setChosen(options[i][0]);
    onChange?.(options[i][0]);
  };

  // The list sits above the dialog, so the dialog's edge cannot cut it off. It follows the button when something moves.
  useLayoutEffect(() => {
    const el = list.current;
    if (!open || !el) return;
    el.showPopover?.();
    const put = () => {
      const box = button.current!.getBoundingClientRect();
      const below = window.innerHeight - box.bottom - 12;
      const above = box.top - 12;
      const up = el.scrollHeight > below && above > below;
      el.style.left = `${box.left}px`;
      el.style.width = `${box.width}px`;
      el.style.maxHeight = `${Math.min(320, up ? above : below)}px`;
      el.style.top = up ? 'auto' : `${box.bottom + 4}px`;
      el.style.bottom = up ? `${window.innerHeight - box.top + 4}px` : 'auto';
    };
    const outside = (e: Event) => {
      const target = e.target as Node;
      if (!el.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    const moved = (e: Event) => { if (e.target !== el) put(); };
    put();
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', moved, true);
    document.addEventListener('animationend', put);
    window.addEventListener('resize', put);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', moved, true);
      document.removeEventListener('animationend', put);
      window.removeEventListener('resize', put);
    };
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const last = options.length - 1;
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(); }
      return;
    }
    const move: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (e.key in move) setActive(move[e.key]);
    else if (e.key === 'Enter' || e.key === ' ') pick(active);
    else if (e.key === 'Escape') setOpen(false);
    else return e.key === 'Tab' ? setOpen(false) : undefined;
    e.preventDefault(); // Escape closes the list, not the dialog around it
    e.stopPropagation();
  };

  return (
    <div className="field" style={wide ? { gridColumn: '1 / -1' } : undefined}>
      <span id={`${id}l`}>{label}</span>
      <button
        ref={button} type="button" className="input select" role="combobox" aria-haspopup="listbox"
        aria-expanded={open} aria-controls={`${id}o`} aria-labelledby={`${id}l ${id}v`}
        aria-activedescendant={open ? `${id}${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}
      >
        <span id={`${id}v`}>{options[index][1]}</span>
        <svg width="14" height="9" viewBox="0 0 14 9" aria-hidden><path d="M1.5 1.5L7 7l5.5-5.5" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg>
      </button>
      <input type="hidden" name={name} value={chosen} />
      {open && (
        <ul ref={list} id={`${id}o`} className="select-list" role="listbox" aria-labelledby={`${id}l`} popover="manual">
          {options.map(([v, text], i) => (
            <li
              key={v} id={`${id}${i}`} role="option" aria-selected={i === index} data-active={i === active || undefined}
              onPointerMove={() => setActive(i)} onClick={() => pick(i)}
            >
              {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
