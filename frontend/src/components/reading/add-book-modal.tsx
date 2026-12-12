"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  BookmarkPlus,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { readingApi } from "@/lib/api";
import { SmartBookCover } from "@/components/reading/smart-book-cover";

interface AddBookModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddBook: (book: any, initialStatus: "WANT_TO_READ" | "READING") => void;
  isAdding?: boolean;
}

export function AddBookModal({
  isOpen,
  onClose,
  onAddBook,
  isAdding = false,
}: AddBookModalProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 450);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setDebouncedQuery("");
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  const { data: rawResults = [], isFetching } = useQuery<any[]>({
    queryKey: ["reading-search-modal", debouncedQuery],
    queryFn: () => readingApi.searchBooks(debouncedQuery),
    enabled: isOpen && debouncedQuery.length >= 3,
    staleTime: 1000 * 60 * 5,
  });

  const results = Array.isArray(rawResults) ? rawResults : [];

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl bg-[#0e0e11] border border-white/[0.08] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <Plus className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                Adicionar Livro
              </h3>
              <p className="text-xs text-zinc-400">
                Busque por título, autor ou ISBN (BrasilAPI + Google Books)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Search input */}
        <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-white/[0.06] shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex: Duna, Hábitos Atômicos, 9788576573135..."
              className="w-full bg-zinc-950 border border-white/[0.08] focus:border-emerald-500/60 rounded-2xl py-2.5 pl-10 pr-10 text-sm text-white placeholder-zinc-500 focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
          {debouncedQuery.length < 3 ? (
            <div className="py-12 text-center space-y-1.5">
              <Search className="w-7 h-7 text-zinc-600 mx-auto" />
              <p className="text-xs font-medium text-zinc-300">
                Digite pelo menos 3 caracteres para pesquisar
              </p>
              <p className="text-[11px] text-zinc-500">
                Dica: buscar pelo ISBN costuma trazer a contagem exata de páginas da edição brasileira.
              </p>
            </div>
          ) : isFetching ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
              <span className="text-xs">Buscando livros...</span>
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
              {results.map((book, idx) => (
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

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={isAdding}
                        onClick={() => onAddBook(book, "WANT_TO_READ")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 text-zinc-400" />
                        Adicionar à fila
                      </button>
                      <button
                        type="button"
                        disabled={isAdding}
                        onClick={() => onAddBook(book, "READING")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Começar a ler
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
