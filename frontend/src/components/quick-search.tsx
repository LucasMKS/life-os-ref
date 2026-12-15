import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, BookOpen, NotebookPen, Plane, Search } from "lucide-react";
import { destinations, type Destination } from "./navigation";
import { Dialog } from "./ui/dialog";

function normalize(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

type CachedItem = { id: string | number; title?: string; destination?: string; author?: string };

export function QuickSearch({ close }: { close: () => void }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState(0);
  // Only use the current account's memory cache, never prefetch all modules.
  const index = useMemo(() => {
    const links: Destination[] = [...destinations];
    const sources = [
      { key: "reading-library", icon: BookOpen, prefix: "/reading/", type: "Livro" },
      { key: "trips", icon: Plane, prefix: "/travel/", type: "Viagem" },
      { key: "quick-notes", icon: NotebookPen, prefix: "/notes?note=", type: "Nota" },
    ];
    for (const { key, icon, prefix, type } of sources) {
      const data = client.getQueryData<CachedItem[]>([key]);
      if (!Array.isArray(data)) continue;
      for (const item of data) {
        const name = item.title || item.destination;
        if (name && item.id != null) links.push({
          icon, to: prefix + encodeURIComponent(item.id), label: type + " · " + name, keywords: item.author,
        });
      }
    }
    return links.map(link => ({ ...link, text: normalize(link.label + " " + (link.keywords ?? "")) }));
  }, [client]);
  const needle = normalize(term.trim());
  const results = needle ? index.filter(item => item.text.includes(needle)).slice(0, 24) : index.slice(0, destinations.length);

  return (
    <Dialog title="Busca rápida" variant="search" onClose={close}>
      <div className="os-searchbox">
        <Search size={18} />
        <input type="search" aria-label="Buscar no Life OS" placeholder="Buscar módulo, livro, viagem ou nota"
          value={term} autoComplete="off" role="combobox" aria-expanded aria-controls="os-results"
          aria-activedescendant={results.length ? "result-" + selected : undefined}
          onChange={event => { setTerm(event.target.value); setSelected(0); document.getElementById("os-results")?.scrollTo(0, 0); }}
          onKeyDown={event => {
            if (!results.length || event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              navigate(results[selected].to);
              close();
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const next = (selected + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
              setSelected(next);
              document.getElementById("result-" + next)?.scrollIntoView({ block: "nearest" });
            }
          }} />
      </div>
      <p className="os-search-help">Módulos e itens já carregados nesta sessão</p>
      <div role="listbox" id="os-results" aria-label="Resultados" className="os-results">
        {results.map(({ label, to, icon: Icon }, i) => (
          <Link key={to} id={"result-" + i} role="option" aria-selected={selected === i} tabIndex={-1}
            to={to} onClick={close} onPointerMove={() => { if (i !== selected) setSelected(i); }}>
            <Icon size={18} /><span className="truncate">{label}</span><ArrowUpRight size={16} />
          </Link>
        ))}
      </div>
      {!results.length && <p role="status" className="text-sm py-6 text-center text-zinc-400">Nenhum resultado nesta sessão.</p>}
    </Dialog>
  );
}
