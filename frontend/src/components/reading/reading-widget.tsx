import { useQuery } from "@tanstack/react-query";
import { BookOpen, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { readingApi } from "@/lib/api";
import { SmartBookCover } from "./smart-book-cover";

interface Book {
  id: string;
  title: string;
  author: string;
  coverUrl?: string | null;
  totalPages: number;
  readPages: number;
  status: "READING" | "READ" | "WANT_TO_READ";
}

export function ReadingWidget() {
  const { data, isPending, isError, refetch } = useQuery<Book[]>({
    queryKey: ["reading-library"], queryFn: readingApi.getLibrary, staleTime: 300_000,
  });
  const books = Array.isArray(data) ? data : [];
  const current = books.find(b => b.status === "READING");
  const queue = books.filter(b => b.status === "WANT_TO_READ").slice(0, 2);
  const progress = current?.totalPages ? Math.max(0, Math.min(100, Math.round(100 * (current.readPages || 0) / current.totalPages))) : 0;

  return <section className="os-panel os-reading">
    <div className="os-card-head">
      <h2><BookOpen className="text-emerald-400" size={18} />Leitura atual</h2>
      <Link to="/reading" aria-label="Abrir estante"><ArrowUpRight size={18}/></Link>
    </div>
    {isPending ? <div className="os-loading" aria-label="Carregando estante" /> :
      isError ? <button className="os-customize m-auto" onClick={() => refetch()}>Recarregar estante</button> :
      <div className="os-books">
        {current ? <Link className="os-current" to={"/reading/" + current.id}>
          <span className="os-spine"><SmartBookCover url={current.coverUrl} title={current.title} className="w-full h-full object-cover" /></span>
          <div className="min-w-0 grow">
            <h3 className="line-clamp-3">{current.title}</h3>
            <p className="truncate">{current.author}</p>
            <strong>{progress}%</strong>
            <progress max={100} value={progress} aria-label="Progresso de leitura" />
            <small>{current.readPages || 0} de {current.totalPages || "—"} páginas</small>
          </div>
        </Link> : <Link to="/reading" className="my-auto text-sm text-zinc-400">Escolher uma leitura na estante</Link>}
        {queue.length > 0 && <div className="os-book-queue">
          <p>Na fila</p>
          {queue.map(book => <Link key={book.id} to={"/reading/" + book.id}>
            <span className="os-spine"><SmartBookCover url={book.coverUrl} title={book.title} className="w-full h-full object-cover" /></span>
            <span className="min-w-0"><strong className="line-clamp-2">{book.title}</strong><small className="block truncate">{book.author}</small></span>
          </Link>)}
        </div>}
      </div>}
  </section>;
}
