import { useMemo, useState } from "react";
import { BookOpen, Check, Dices, Shuffle } from "lucide-react";
import { BatchedItems } from "@/components/ui/batched-items";
import { CollectionSearch } from "@/components/ui/collection-search";
import { Dialog } from "@/components/ui/dialog";
import { SmartBookCover } from "./smart-book-cover";

export interface PickerBook {
  id: string;
  title: string;
  author: string;
  coverUrl: string;
  totalPages: number;
}

interface Props {
  onClose: () => void;
  wantToReadBooks: PickerBook[];
  onStartReading: (book: PickerBook) => void;
  isStarting: boolean;
  failed: boolean;
}

export default function NextBookPickerModal({ onClose, wantToReadBooks: books, onStartReading, isStarting, failed }: Props) {
  const [custom, setCustom] = useState(false);
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState(() => new Set<string>());
  const [winner, setWinner] = useState<PickerBook | null>(null);
  const search = filter.trim().toLowerCase();
  const results = useMemo(() => !search ? books : books.filter(book =>
    book.title?.toLowerCase().includes(search) || book.author?.toLowerCase().includes(search)), [books, search]);
  const pool = useMemo(() => custom ? books.filter(book => selected.has(book.id)) : books, [books, custom, selected]);

  function updateSelection(next: Set<string>) {
    setSelected(next);
    setWinner(null);
  }

  function draw() {
    if (!pool.length || isStarting) return;
    const choices = winner && pool.length > 1 ? pool.filter(book => book.id !== winner.id) : pool;
    setWinner(choices[Math.floor(Math.random() * choices.length)]);
  }

  return (
    <Dialog title="Escolher próxima leitura" variant="form" onClose={onClose} busy={isStarting}>
      <div className="os-book-picker">
        <div className="os-pick-mode">
          <button type="button" aria-pressed={!custom} disabled={isStarting}
            onClick={() => { setCustom(false); setWinner(null); setFilter(""); }}>Toda a fila ({books.length})</button>
          <button type="button" aria-pressed={custom} disabled={isStarting}
            onClick={() => { setCustom(true); setWinner(null); }}>Selecionar livros</button>
        </div>
        {custom && <>
          <CollectionSearch label="Pesquisar na fila" clearLabel="Limpar pesquisa" onFilter={setFilter} />
          <div className="os-pick-bulk">
            <button type="button" disabled={isStarting || !results.length}
              onClick={() => updateSelection(new Set([...selected, ...results.map(book => book.id)]))}>
              {search ? "Marcar resultados" : "Marcar todos"}
            </button>
            <button type="button" disabled={isStarting || !selected.size} onClick={() => updateSelection(new Set())}>
              Limpar seleção
            </button>
          </div>
          <div className="os-pick-list" role="group" aria-label="Livros da fila">
            {!results.length && <p>Nenhum livro encontrado.</p>}
            <BatchedItems items={results} resetOn={search} size={12} label="livros">
              {book => <button key={book.id} type="button" disabled={isStarting}
                aria-pressed={selected.has(book.id)} onClick={() => {
                  const next = new Set(selected);
                  if (next.has(book.id)) next.delete(book.id);
                  else next.add(book.id);
                  updateSelection(next);
                }}>
                <span><strong>{book.title}</strong><small>{book.author}</small></span>
                {selected.has(book.id) && <Check size={18} aria-hidden />}
              </button>}
            </BatchedItems>
          </div>
        </>}
        <div className="os-pick-result" role="status">
          {winner ? <>
            <SmartBookCover title={winner.title} url={winner.coverUrl} className="w-16 aspect-[2/3] rounded-lg object-cover shrink-0" />
            <div><small>Próxima leitura</small><strong>{winner.title}</strong>
              <span>{winner.author}{winner.totalPages > 0 && " · " + winner.totalPages + " páginas"}</span></div>
          </> : <>
            <Dices size={26} aria-hidden />
            <span>{!pool.length ? "Selecione pelo menos um livro." :
              pool.length === 1 ? "1 livro selecionado" : pool.length + " livros no sorteio"}</span>
          </>}
        </div>
        {failed && <p role="alert" className="os-form-error">Não foi possível iniciar a leitura. Tente novamente.</p>}
        <div className="os-pick-actions">
          <button type="button" className={winner ? "os-customize" : "os-primary"}
            onClick={draw} disabled={isStarting || !pool.length}>
            <Shuffle size={16} />{winner ? "Sortear outro" : "Sortear livro"}
          </button>
          {winner && <button type="button" className="os-primary" onClick={() => onStartReading(winner)} disabled={isStarting}>
            <BookOpen size={16} />{isStarting ? "Iniciando…" : "Começar a ler agora"}
          </button>}
        </div>
      </div>
    </Dialog>
  );
}
