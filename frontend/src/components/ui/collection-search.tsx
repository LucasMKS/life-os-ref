import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";

type Props = {
  label: string;
  clearLabel: string;
  className?: string;
  onFilter: (value: string) => void;
};

// Keep keystrokes local so changing the input never waits for a large list.
// Enter applies immediately. Clearing the field also cancels a queued filter.
export function CollectionSearch({ label, clearLabel, className, onFilter }: Props) {
  const [term, setTerm] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function update(value: string, immediate = false) {
    setTerm(value);
    window.clearTimeout(timer.current);
    if (immediate || !value) onFilter(value);
    else timer.current = window.setTimeout(() => onFilter(value), 140);
  }

  return (
    <div className={`relative min-w-0 ${className ?? ""}`}>
      <Search aria-hidden className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        ref={input}
        type="text"
        enterKeyHint="search"
        value={term}
        onChange={event => update(event.target.value)}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") update(term, true);
          if (event.key === "Escape" && term) update("");
        }}
        aria-label={label}
        placeholder={label + "..."}
        className="w-full min-h-11 bg-surface border border-white/[0.08] focus:border-white/20 rounded-xl pl-10 pr-11 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
      />
      {term && (
        <button type="button" aria-label={clearLabel} onClick={() => { update(""); input.current?.focus(); }}
          className="absolute right-0 top-1/2 -translate-y-1/2 size-11 grid place-items-center text-zinc-400 hover:text-white rounded-xl">
          <X aria-hidden size={16} />
        </button>
      )}
    </div>
  );
}
