import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

type Props<T> = {
  items: readonly T[];
  children: (item: T) => ReactNode;
  size?: number;
  resetOn?: string;
  label: string;
};

// Filter and sort the full collection before rendering. Reset only the batch
// size when filtering so existing cards and their images stay mounted.
export function BatchedItems<T>({ items, children, label, size = 24, resetOn }: Props<T>) {
  const [expanded, setExpanded] = useState<{ filter?: string; limit: number } | null>(null);
  if (expanded && expanded.filter !== resetOn) setExpanded(null);
  const limit = expanded?.limit ?? size;
  return <>
    {items.slice(0, limit).map(children)}
    {items.length > limit && (
      <button type="button" className="os-show-more"
        onClick={() => setExpanded({ filter: resetOn, limit: limit + size })}>
        <ChevronDown size={16} aria-hidden />
        Mostrar mais {label}
        <span>{limit} de {items.length}</span>
      </button>
    )}
  </>;
}
