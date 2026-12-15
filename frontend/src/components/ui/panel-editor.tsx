import { useRef, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowUp, Columns2, GripVertical, MoveHorizontal, RotateCcw } from "lucide-react";
import { Dialog } from "./dialog";

export type Panel = { id: string; visible: boolean; wide: boolean };
type Props = {
  initial: Panel[];
  defaults: Panel[];
  names: Record<string, string>;
  save: (panels: Panel[]) => void;
  close: () => void;
};

export function PanelEditor({ initial, defaults, names, save, close }: Props) {
  const [draft, setDraft] = useState(initial);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const count = draft.filter(p => p.visible).length;
  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= draft.length) return;
    const reordered = draft.slice();
    reordered.splice(to, 0, ...reordered.splice(from, 1));
    setDraft(reordered);
  }
  function pointerMove(e: PointerEvent) {
    if (!drag || !list.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = list.current.getBoundingClientRect();
    if (e.clientY < box.top + 26) list.current.scrollTop -= 12;
    if (e.clientY > box.bottom - 26) list.current.scrollTop += 12;
    const row = document.elementFromPoint(box.left + box.width / 2,
      Math.max(box.top + 1, Math.min(e.clientY, box.bottom - 1)))?.closest<HTMLElement>("[data-order]");
    const to = Number(row?.dataset.order);
    if (Number.isInteger(to) && drag.to !== to) setDrag({ ...drag, to });
  }

  return (
    <Dialog title="Personalizar painel" variant="sheet" onClose={close}>
      <p className="os-editor-help">Arraste ou use as setas. Os módulos amplos ocupam duas colunas quando há espaço.</p>
      <ol ref={list} className="os-editor">
        {draft.map((row, i) => {
          const name = names[row.id];
          const toggle = (field: "visible" | "wide") => setDraft(draft.map(r => r === row ? { ...r, [field]: !r[field] } : r));
          return (
            <li key={row.id} data-order={i} data-moving={drag?.from === i} data-target={drag?.to === i}>
              <span aria-hidden className="os-handle"
                onPointerDown={e => {
                  if (!e.isPrimary || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ from: i, to: i });
                }}
                onPointerMove={pointerMove}
                onPointerCancel={() => setDrag(null)}
                onLostPointerCapture={() => setDrag(null)}
                onPointerUp={() => { if (drag) move(drag.from, drag.to); setDrag(null); }}>
                <GripVertical size={18} />
              </span>
              <label><input type="checkbox" checked={row.visible} disabled={row.visible && count === 1}
                onChange={() => toggle("visible")} />{name}</label>
              <button className="os-icon" title={row.wide ? "Usar uma coluna" : "Usar duas colunas"} aria-label={"Ampliar " + name}
                aria-pressed={row.wide} onClick={() => toggle("wide")}>
                {row.wide ? <MoveHorizontal size={18} /> : <Columns2 size={16} />}
              </button>
              <button className="os-icon" aria-label={"Subir " + name} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={17} /></button>
              <button className="os-icon" aria-label={"Descer " + name} disabled={i === draft.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={17} /></button>
            </li>
          );
        })}
      </ol>
      <footer className="os-editor-footer">
        <button onClick={() => setDraft(defaults)}><RotateCcw size={15} />Restaurar padrão</button>
        <button className="os-primary" onClick={() => save(draft)}>Salvar painel</button>
      </footer>
    </Dialog>
  );
}
