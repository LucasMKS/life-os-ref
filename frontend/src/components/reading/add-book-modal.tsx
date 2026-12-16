"use client";

import { Dialog } from "@/components/ui/dialog";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  BookmarkPlus,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { readingApi } from "@/lib/api";
import { SmartBookCover } from "@/components/reading/smart-book-cover";

interface AddBookModalProps {
  failed: boolean;
  onClose: () => void;
  onAddBook: (book: any, initialStatus: "WANT_TO_READ" | "READING", onSuccess: () => void) => void;
  isAdding?: boolean;
}

export function AddBookModal({
  failed,
  onClose,
  onAddBook,
  isAdding = false,
}: AddBookModalProps) {
  const [added, setAdded] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 450);
    return () => window.clearTimeout(timer);
  }, [query]);

  const { data: rawResults = [], isFetching, isError, refetch } = useQuery<any[]>({
    queryKey: ["reading-search-modal", debouncedQuery],
    queryFn: ({ signal }) => readingApi.searchBooks(debouncedQuery, signal),
    enabled: debouncedQuery.length >= 3 && debouncedQuery === query.trim(),
    staleTime: 1000 * 60 * 5,
  });

  const results = Array.isArray(rawResults) ? rawResults : [];

  return (
    <Dialog variant="form" title="Adicionar livro" onClose={onClose} busy={isAdding} closeOnEscape={false}>
        <div className="pb-3 border-b border-white/[0.06]">
          <p className="text-sm text-zinc-400 mb-3">Pesquise no Google Books por título, autor ou ISBN.</p>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Pesquisar livro"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Título, autor ou ISBN"
              className="w-full bg-zinc-950 border border-white/[0.08] focus:border-emerald-500/60 rounded-2xl py-2.5 pl-10 pr-10 text-sm text-white placeholder-zinc-500 focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                aria-label="Limpar busca de livros"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        {failed && <p className="os-form-error" role="alert">Não foi possível adicionar o livro. Tente novamente.</p>}
        <div className="os-book-results">
          {query.trim().length < 3 ? (
            <div className="py-12 text-center space-y-1.5">
              <Search className="w-7 h-7 text-zinc-600 mx-auto" />
              <p className="text-xs font-medium text-zinc-300">
                Digite pelo menos 3 caracteres para pesquisar
              </p>
              <p className="text-[11px] text-zinc-500">
                Dica: buscar pelo ISBN costuma trazer a contagem exata de páginas da edição brasileira.
              </p>
            </div>
          ) : isFetching || debouncedQuery !== query.trim() ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
              <span className="text-xs">Buscando livros...</span>
            </div>
          ) : isError ? (
            <div className="py-4 text-center">
              <p role="alert" className="mb-2 text-sm">Não foi possível consultar o catálogo.</p>
              <button type="button" className="os-primary" onClick={() => refetch()}>Tentar novamente</button>
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center space-y-1">
              <p className="text-sm font-medium text-zinc-300">
                Nenhum livro encontrado para &quot;{debouncedQuery}&quot;
              </p>
              <p className="text-xs text-zinc-500">
                Tente buscar apenas pelo título principal ou pelo ISBN.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {results.map((book, idx) => {
                const key = JSON.stringify([book.id, book.title, book.author, book.publisher, book.coverUrl, book.totalPages]);
                const add = (status: "WANT_TO_READ" | "READING") =>
                  onAddBook(book, status, () => setAdded(prev => ({
                    ...prev, [key]: status === "READING" ? "Adicionado a Lendo Agora" : "Adicionado à fila",
                  })));
                return (
                  <div
                    key={`${book.title}-${idx}`}
                    className="flex gap-3.5 p-3 rounded-2xl bg-zinc-900/50 border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                  >
                    <div className="w-14 h-20 rounded-xl overflow-hidden bg-zinc-950 border border-white/[0.08] shrink-0">
                      <SmartBookCover
                        url={book.coverUrl}
                        title={book.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-white line-clamp-1">
                          {book.title}
                        </h4>
                        <p className="text-xs text-zinc-400 truncate">
                          {book.author || "Autor desconhecido"}
                        </p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-zinc-500">
                          {book.totalPages > 0 && (
                            <span className="font-mono">{book.totalPages} págs</span>
                          )}
                          {book.publisher && (
                            <span className="truncate max-w-[180px]">• {book.publisher}</span>
                          )}
                        </div>
                      </div>

                      {added[key] ? (
                        <span role="status" className="text-xs font-medium text-emerald-400">{added[key]}</span>
                      ) : (
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            disabled={isAdding}
                            onClick={() => add("WANT_TO_READ")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <BookmarkPlus className="w-3.5 h-3.5 text-zinc-400" />
                            Adicionar à fila
                          </button>
                          <button
                            type="button"
                            disabled={isAdding}
                            onClick={() => add("READING")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            Começar a ler
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
    </Dialog>
  );
}
