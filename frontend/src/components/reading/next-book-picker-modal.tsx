"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Dices,
  Loader2,
  Shuffle,
  Sparkles,
  X,
} from "lucide-react";
import { SmartBookCover } from "@/components/reading/smart-book-cover";

export interface PickerBook {
  id: string;
  title: string;
  author: string;
  coverUrl: string;
  totalPages: number;
  readPages: number;
  status: "READING" | "READ" | "WANT_TO_READ";
}

interface NextBookPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  wantToReadBooks: PickerBook[];
  onStartReading: (book: PickerBook) => void;
  isStarting?: boolean;
}

export function NextBookPickerModal({
  isOpen,
  onClose,
  wantToReadBooks,
  onStartReading,
  isStarting = false,
}: NextBookPickerModalProps) {
  const [mode, setMode] = useState<"all" | "custom">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [previewBook, setPreviewBook] = useState<PickerBook | null>(null);
  const [winnerBook, setWinnerBook] = useState<PickerBook | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode("all");
      setSelectedIds([]);
      setIsSpinning(false);
      setPreviewBook(null);
      setWinnerBook(null);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      if (timerRef.current) window.clearTimeout(timerRef.current);
    }
    return () => {
      document.body.style.overflow = "";
      if (timerRef.current) window.clearTimeout(timerRef.current);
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

  const pool = useMemo(() => {
    if (mode === "all") return wantToReadBooks;
    const idSet = new Set(selectedIds);
    return wantToReadBooks.filter((b) => idSet.has(b.id));
  }, [mode, wantToReadBooks, selectedIds]);

  const toggleCandidate = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setWinnerBook(null);
  };

  const handleDraw = () => {
    if (pool.length === 0 || isSpinning) return;

    if (pool.length === 1) {
      setWinnerBook(pool[0]);
      setPreviewBook(pool[0]);
      return;
    }

    setIsSpinning(true);
    setWinnerBook(null);

    // Escolhe o vencedor evitando repetir o mesmo da rodada anterior se possível
    const candidates =
      winnerBook && pool.length > 1
        ? pool.filter((b) => b.id !== winnerBook.id)
        : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];

    const totalTicks = 14;
    let tick = 0;

    const runTick = () => {
      tick++;
      if (tick < totalTicks) {
        const randomItem = pool[Math.floor(Math.random() * pool.length)];
        setPreviewBook(randomItem);
        const delay = 55 + tick * 14; // desacelera suavemente
        timerRef.current = window.setTimeout(runTick, delay);
      } else {
        setPreviewBook(chosen);
        setWinnerBook(chosen);
        setIsSpinning(false);
      }
    };

    runTick();
  };

  if (!isOpen) return null;

  const displayedBook = winnerBook ?? previewBook;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-xl bg-[#0e0e11] border border-white/[0.08] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <Dices className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                Escolher Próximo Livro
              </h3>
              <p className="text-xs text-zinc-400">
                Sorteie da sua fila de leitura ({wantToReadBooks.length}{" "}
                {wantToReadBooks.length === 1 ? "livro" : "livros"})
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {wantToReadBooks.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Dices className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-sm font-semibold text-zinc-300">
                Sua fila de leitura está vazia
              </p>
              <p className="text-xs text-zinc-500">
                Adicione livros em &quot;Quero Ler&quot; para poder sortear sua próxima leitura.
              </p>
            </div>
          ) : (
            <>
              {/* Mode Selector */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-950/90 border border-white/[0.06] rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode("all");
                    setWinnerBook(null);
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    mode === "all"
                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      : "text-zinc-400 hover:text-zinc-200 border border-transparent"
                  }`}
                >
                  Toda a fila ({wantToReadBooks.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("custom");
                    setWinnerBook(null);
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    mode === "custom"
                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      : "text-zinc-400 hover:text-zinc-200 border border-transparent"
                  }`}
                >
                  Escolher candidatos{" "}
                  {selectedIds.length > 0 ? `(${selectedIds.length})` : ""}
                </button>
              </div>

              {/* Candidate Selector (when mode === "custom") */}
              {mode === "custom" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>Selecione apenas os livros entre os quais está em dúvida:</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIds(wantToReadBooks.map((b) => b.id))
                        }
                        className="text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                      >
                        Todos
                      </button>
                      {selectedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedIds([])}
                          className="text-zinc-500 hover:text-zinc-300 cursor-pointer"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {wantToReadBooks.map((book) => {
                      const isSelected = selectedIds.includes(book.id);
                      return (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() => toggleCandidate(book.id)}
                          className={`w-full flex items-center gap-3 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            isSelected
                              ? "bg-emerald-500/10 border-emerald-500/35"
                              : "bg-zinc-900/50 border-white/[0.06] hover:border-white/[0.12]"
                          }`}
                        >
                          <div
                            className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? "bg-emerald-500 border-emerald-400 text-zinc-950"
                                : "bg-zinc-950 border-zinc-700 text-transparent"
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                          <div className="w-7 h-10 rounded overflow-hidden bg-zinc-900 shrink-0 border border-white/[0.08]">
                            <SmartBookCover
                              url={book.coverUrl}
                              title={book.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-zinc-100 truncate">
                              {book.title}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {book.author || "Autor desconhecido"}
                              {book.totalPages > 0 ? ` • ${book.totalPages} págs` : ""}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Result / Roulette Stage */}
              <div
                className={`relative rounded-2xl border p-5 overflow-hidden transition-all ${
                  winnerBook
                    ? "bg-gradient-to-br from-emerald-950/40 via-zinc-900/80 to-zinc-950 border-emerald-500/35 shadow-lg shadow-emerald-950/30"
                    : "bg-zinc-900/45 border-white/[0.07]"
                }`}
              >
                {displayedBook ? (
                  <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                    <div
                      className={`w-24 h-36 rounded-xl overflow-hidden bg-zinc-900 border shadow-xl shrink-0 transition-transform duration-150 ${
                        isSpinning
                          ? "scale-95 opacity-80 border-white/10"
                          : "scale-100 border-emerald-500/40"
                      }`}
                    >
                      <SmartBookCover
                        url={displayedBook.coverUrl}
                        title={displayedBook.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {winnerBook && !isSpinning ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          <Sparkles className="w-3 h-3" /> Próxima leitura sorteada!
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400">
                          <Shuffle className="w-3 h-3 animate-spin" /> Sorteando...
                        </span>
                      )}
                      <h4 className="text-base sm:text-lg font-bold text-white leading-snug line-clamp-2">
                        {displayedBook.title}
                      </h4>
                      <p className="text-xs text-zinc-400">
                        {displayedBook.author || "Autor desconhecido"}
                      </p>
                      {displayedBook.totalPages > 0 && (
                        <p className="text-[11px] text-zinc-500 font-mono">
                          {displayedBook.totalPages} páginas
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-5 text-center space-y-1.5">
                    <Dices className="w-7 h-7 text-emerald-400/70 mx-auto" />
                    <p className="text-xs font-medium text-zinc-300">
                      {pool.length > 0
                        ? `Pronto para sortear entre ${pool.length} ${
                            pool.length === 1 ? "livro" : "livros"
                          }`
                        : "Selecione ao menos 1 livro candidato acima"}
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {wantToReadBooks.length > 0 && (
          <div className="px-5 sm:px-6 py-4 border-t border-white/[0.07] bg-[#0e0e11] flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDraw}
              disabled={pool.length === 0 || isSpinning}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                winnerBook
                  ? "bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 border border-white/[0.1]"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20"
              }`}
            >
              <Shuffle className={`w-4 h-4 ${isSpinning ? "animate-spin" : ""}`} />
              {winnerBook ? "Sortear outro" : "Sortear livro"}
            </button>

            {winnerBook && !isSpinning && (
              <button
                type="button"
                onClick={() => onStartReading(winnerBook)}
                disabled={isStarting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50"
              >
                {isStarting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <BookOpen className="w-4 h-4" />
                )}
                Começar a ler agora
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
