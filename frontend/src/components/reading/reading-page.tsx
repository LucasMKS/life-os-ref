"use client";

import { useLocalDate } from "@/lib/hooks/use-clock";
import { CollectionSearch } from "@/components/ui/collection-search";
import { BatchedItems } from "@/components/ui/batched-items";
import { lazy, Suspense, useRef, useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpDown, Check, ChevronDown,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Dices,
  Edit2,
  Loader2,
  PauseCircle,
  Plus,
  Star,
  Target,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { readingApi } from "@/lib/api";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { SmartBookCover } from "@/components/reading/smart-book-cover";
import { ReadingStatsSection } from "@/components/reading/reading-stats-section";

import {
  PageHeader,
  SurfacePanel,
  FilterPill,
  EmptyState,
} from "@/components/ui/page-shell";

interface Book {
  id: string;
  title: string;
  author: string;
  coverUrl: string;
  totalPages: number;
  readPages: number;
  status: "READING" | "READ" | "WANT_TO_READ";
  genres?: string[];
  startedAt?: string;
  finishedAt?: string;
  createdAt?: string;
  rating?: number;
  review?: string;
}

type ShelfFilter = "ALL" | "READING" | "WANT_TO_READ" | "READ";
const EMPTY_LIBRARY: Book[] = [];
const NextBookPickerModal = lazy(() => import("./next-book-picker-modal"));
const AddBookModal = lazy(() => import("./add-book-modal").then(m => ({ default: m.AddBookModal })));

type SortOption = "recent" | "rating" | "title" | "shortest" | "longest";

const ReadingSkeleton = () => (
  <div className="bg-canvas rounded-2xl border border-white/[0.06] p-4 animate-pulse flex gap-4">
    <div className="w-24 aspect-[2/3] bg-white/[0.05] rounded-xl shrink-0" />
    <div className="flex-1 flex flex-col gap-3 py-1">
      <div className="h-4 w-3/4 bg-white/[0.05] rounded" />
      <div className="h-3 w-1/2 bg-white/[0.04] rounded" />
      <div className="h-2 w-full bg-white/[0.06] rounded-full mt-auto" />
      <div className="h-8 w-full bg-white/[0.04] rounded-xl" />
    </div>
  </div>
);

export function ReadingDashboard() {
  const queryClient = useQueryClient();
  const currentYear = useLocalDate().getFullYear();

  const [shelfSearch, setShelfSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<ShelfFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("recent");

  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingType, setEditingType] = useState<"PROGRESS" | "TOTAL" | null>(null);
  const [progressInputMode, setProgressInputMode] = useState<"page" | "delta">("page");
  const [inlineValue, setInlineValue] = useState("");

  const { data: rawLibrary = EMPTY_LIBRARY, isLoading: loadingLibrary, isError: libraryFailed } = useQuery<Book[]>({
    queryKey: ["reading-library"],
    queryFn: readingApi.getLibrary,
    staleTime: 1000 * 60 * 5,
  });

  const { data: goalData } = useQuery({
    queryKey: ["reading-goal", currentYear],
    queryFn: () => readingApi.getReadingGoal(currentYear),
    staleTime: 1000 * 60 * 10,
  });

  const library = Array.isArray(rawLibrary) ? rawLibrary : EMPTY_LIBRARY;

  const invalidateAllReading = () => {
    queryClient.invalidateQueries({ queryKey: ["reading-library"] });
    queryClient.invalidateQueries({ queryKey: ["book-details"] });
    queryClient.invalidateQueries({ queryKey: ["reading-pulse"] });
    queryClient.invalidateQueries({ queryKey: ["reading-summary"] });
    queryClient.invalidateQueries({ queryKey: ["reading-recent-notes"] });
  };

  const addBookMutation = useMutation({
    mutationFn: ({
      book,
      initialStatus,
    }: {
      book: any;
      initialStatus: "WANT_TO_READ" | "READING";
    }) =>
      readingApi.addBook({
        ...book,
        status: initialStatus,
      }),
    onSuccess: (_, variables) => {
      toast.success(
        variables.initialStatus === "READING"
          ? "Livro adicionado em Lendo Agora!"
          : "Livro adicionado à fila de leitura!",
      );
      invalidateAllReading();
    },
  });

  const updateProgressMutation = useMutation({
    mutationFn: readingApi.updateProgress,
    onSuccess: () => {
      toast.success("Progresso atualizado!");
      setEditingId(null);
      setEditingType(null);
      setInlineValue("");
      invalidateAllReading();
    },
    onError: () => toast.error("Erro ao atualizar progresso."),
  });

  const updateStatusMutation = useMutation({
    mutationFn: readingApi.updateStatus,
    onSuccess: (_, variables) => {
      if (variables.status === "READING") {
        toast.success("Leitura iniciada! Boa leitura 📖");
        setIsPickerOpen(false);
      } else if (variables.status === "WANT_TO_READ") {
        toast.info("Livro pausado e movido para a fila de leitura.");
      } else {
        toast.success("Livro marcado como finalizado!");
      }
      invalidateAllReading();
    },
    onError: () => toast.error("Erro ao atualizar status do livro."),
  });

  const updateGoalMutation = useMutation({
    mutationFn: readingApi.updateReadingGoal,
    onSuccess: () => {
      toast.success("Meta anual atualizada!");
      setIsEditingGoal(false);
      queryClient.invalidateQueries({ queryKey: ["reading-goal", currentYear] });
    },
    onError: () => toast.error("Erro ao salvar meta anual."),
  });

  const deleteBookMutation = useMutation({
    mutationFn: readingApi.deleteBook,
    onSuccess: () => {
      toast.success("Livro removido da estante.");
      invalidateAllReading();
    },
    onError: () => toast.error("Erro ao remover livro."),
  });

  const startEditingProgress = (book: Book) => {
    setEditingId(book.id);
    setEditingType("PROGRESS");
    setProgressInputMode("page");
    setInlineValue(String(book.readPages ?? 0));
  };

  const startEditingTotal = (book: Book) => {
    setEditingId(book.id);
    setEditingType("TOTAL");
    setInlineValue(String(book.totalPages ?? 0));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingType(null);
    setInlineValue("");
  };

  const handleQuickAddPages = (book: Book, delta: number) => {
    const current = book.readPages ?? 0;
    const total = book.totalPages ?? 0;
    const nextPages = total > 0 ? Math.min(total, current + delta) : current + delta;
    updateProgressMutation.mutate({
      id: book.id,
      pagesRead: nextPages,
      totalPages: total,
    });
  };

  const saveInlineEdit = (book: Book) => {
    if (!inlineValue.trim()) {
      toast.error("Informe o número de páginas.");
      return;
    }
    const val = Number(inlineValue);
    if (!Number.isInteger(val)) {
      toast.error("Informe um número inteiro de páginas.");
      return;
    }
    if (val < 0) {
      toast.error("O valor não pode ser negativo.");
      return;
    }

    if (editingType === "PROGRESS") {
      const current = book.readPages ?? 0;
      const targetPages =
        progressInputMode === "delta" ? current + val : val;

      if (book.totalPages > 0 && targetPages > book.totalPages) {
        toast.error(
          `A página lida não pode ser maior que o total (${book.totalPages}).`,
        );
        return;
      }
      if (targetPages < current && !confirm(
        `Voltar para a página ${targetPages}? O ritmo de leitura será corrigido a partir das sessões mais recentes.`
      )) return;
      updateProgressMutation.mutate({
        id: book.id,
        pagesRead: targetPages,
        totalPages: book.totalPages,
      });
    } else if (editingType === "TOTAL") {
      if (val < (book.readPages ?? 0)) {
        toast.error(
          `O total não pode ser menor que as páginas já lidas (${book.readPages ?? 0}).`,
        );
        return;
      }
      updateProgressMutation.mutate({
        id: book.id,
        pagesRead: book.readPages ?? 0,
        totalPages: val,
      });
    }
  };

  const handleDelete = (id: string, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (confirm("Remover este livro da estante, incluindo suas anotações e sessões de leitura?")) {
      deleteBookMutation.mutate(id);
    }
  };

  const sortedLibrary = useMemo(() => {
    const copy = [...library];
    switch (sortBy) {
      case "rating":
        return copy.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
      case "title":
        return copy.sort((a, b) => (a.title ?? "").localeCompare(b.title ?? "", "pt-BR"));
      case "shortest":
        return copy.sort((a, b) => (a.totalPages || 99999) - (b.totalPages || 99999));
      case "longest":
        return copy.sort((a, b) => (b.totalPages || 0) - (a.totalPages || 0));
      default:
        return copy.sort((a, b) => {
          const dateA = a.finishedAt || a.startedAt || a.createdAt || "";
          const dateB = b.finishedAt || b.startedAt || b.createdAt || "";
          return dateB.localeCompare(dateA);
        });
    }
  }, [library, sortBy]);

  const filteredLibrary = useMemo(() => {
    const q = shelfSearch.trim().toLowerCase();
    return q
      ? sortedLibrary.filter(
          (b) =>
            (b.title ?? "").toLowerCase().includes(q) ||
            (b.author ?? "").toLowerCase().includes(q),
        )
      : sortedLibrary;
  }, [sortedLibrary, shelfSearch]);

  const { currentlyReading, wantToRead, read } = useMemo(() => ({
    currentlyReading: filteredLibrary.filter(b => b.status === "READING"),
    wantToRead: filteredLibrary.filter(b => b.status === "WANT_TO_READ"),
    read: filteredLibrary.filter(b => b.status === "READ"),
  }), [filteredLibrary]);
  const allWantToRead = useMemo(() => library.filter(b => b.status === "WANT_TO_READ"), [library]);
  const batchKey = shelfSearch + sortBy;

  // Meta anual
  const booksReadThisYear = useMemo(() => {
    return library.filter((b) => {
      if (b.status !== "READ") return false;
      const dateStr = b.finishedAt || b.startedAt || b.createdAt;
      if (!dateStr) return false;
      return new Date(dateStr).getFullYear() === currentYear;
    }).length;
  }, [library, currentYear]);

  const targetBooks = goalData?.targetBooks ?? 12;
  const goalPercent = Math.min(
    100,
    Math.round((booksReadThisYear / Math.max(1, targetBooks)) * 100),
  );
  const remainingForGoal = Math.max(0, targetBooks - booksReadThisYear);

  const renderReadingCard = (book: Book) => {
    const total = book.totalPages ?? 0;
    const current = book.readPages ?? 0;
    const remaining = Math.max(0, total - current);
    const progressPercent =
      total > 0 ? Math.min(100, Math.max(0, Math.round((current / total) * 100))) : 0;
    const isEditingProgress = editingId === book.id && editingType === "PROGRESS";
    const isEditingTotal = editingId === book.id && editingType === "TOTAL";

    return (
      <div
        key={book.id}
        className="os-reading-active rounded-2xl border border-white/[0.07] hover:border-emerald-500/30 transition-colors group"
      >
        <div className="os-reading-now relative p-4 flex gap-4">
          {/* Full Uncropped Book Cover */}
          <Link
            to={`/reading/${book.id}`}
            aria-label={`Abrir livro ${book.title}`}
            className="w-24 sm:w-28 aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/[0.1] shadow-xl shrink-0 mx-auto sm:mx-0 block hover:scale-[1.02] transition-transform"
          >
            <SmartBookCover
              url={book.coverUrl}
              title={book.title}
              className="w-full h-full object-cover"
            />
          </Link>

          {/* Info & Controls */}
          <div className="os-current-details flex-1 min-w-0 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-start justify-between gap-2">
                <Link to={`/reading/${book.id}`} className="min-w-0 flex-1 group/title">
                  <h3 className="font-bold text-base leading-snug text-white group-hover/title:text-emerald-300 transition-colors line-clamp-2">
                    {book.title}
                  </h3>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">
                    {book.author || "Autor desconhecido"}
                  </p>
                </Link>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateStatusMutation.mutate({
                        bookId: book.id,
                        status: "WANT_TO_READ",
                      })
                    }
                    title="Pausar e voltar para a fila"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
                  >
                    <PauseCircle className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(book.id, e)}
                    title="Remover da estante"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Progress numbers + bar */}
              <div className="os-current-progress mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-400 tabular-nums">
                    {progressPercent}%
                    {remaining > 0 && (
                      <span className="text-zinc-500 font-normal ml-1.5">
                        ({remaining} págs restantes)
                      </span>
                    )}
                  </span>

                  <div className="flex items-center gap-1">
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {current}
                    </span>
                    <span className="text-zinc-600 font-mono">/</span>
                    {isEditingTotal ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={current}
                          value={inlineValue}
                          onChange={(e) => setInlineValue(e.target.value)}
                          className="w-16 bg-zinc-950 border border-white/[0.15] rounded-lg px-1.5 py-0.5 text-xs font-mono text-zinc-200 text-center focus:outline-none focus:border-emerald-500/50"
                          autoFocus
                          onKeyDown={(e) => e.key === "Enter" && saveInlineEdit(book)}
                        />
                        <button
                          type="button"
                          onClick={() => saveInlineEdit(book)}
                          className="text-emerald-400 p-0.5 cursor-pointer"
                          aria-label="Salvar total"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="text-zinc-500 p-0.5 cursor-pointer"
                          aria-label="Cancelar"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEditingTotal(book)}
                        className="inline-flex items-center gap-1 font-mono text-zinc-400 hover:text-white transition-colors cursor-pointer"
                        title="Clique para editar o total de páginas"
                      >
                        <span className="tabular-nums">{total}</span>
                        <Edit2 className="w-2.5 h-2.5 opacity-60" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 rounded-full transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Quick Progress Controls */}
            {isEditingProgress ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-1 bg-zinc-950/90 p-0.5 rounded-xl border border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => {
                      setProgressInputMode("page");
                      setInlineValue(String(book.readPages ?? 0));
                    }}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      progressInputMode === "page"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Estou na pág.
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProgressInputMode("delta");
                      setInlineValue("");
                    }}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      progressInputMode === "delta"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    + Págs lidas hoje
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    max={progressInputMode === "page" && total > 0 ? total : undefined}
                    placeholder={
                      progressInputMode === "delta" ? "Ex: 25" : String(current)
                    }
                    value={inlineValue}
                    onChange={(e) => setInlineValue(e.target.value)}
                    className="w-24 bg-zinc-950 border border-white/[0.12] rounded-xl px-3 py-1.5 text-xs font-mono font-semibold text-white text-center focus:outline-none focus:border-emerald-500/60"
                    autoFocus
                    onKeyDown={(e) => e.key === "Enter" && saveInlineEdit(book)}
                  />
                  <button
                    type="button"
                    onClick={() => saveInlineEdit(book)}
                    disabled={updateProgressMutation.isPending}
                    className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {updateProgressMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Salvar
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="px-2.5 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 rounded-xl transition-colors cursor-pointer"
                    aria-label="Cancelar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <div className="flex items-center gap-1.5">
                  {[10, 20, 30].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      disabled={updateProgressMutation.isPending}
                      onClick={() => handleQuickAddPages(book, delta)}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-300 text-[11px] font-mono font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      title={`Somar +${delta} páginas lidas`}
                    >
                      +{delta}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => startEditingProgress(book)}
                  disabled={isEditingTotal}
                  className="px-3 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 text-xs font-medium rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Atualizar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderWantToReadCard = (book: Book) => (
    <article
      key={book.id}
      className="os-queue-book relative flex items-center gap-3.5 p-3 bg-canvas border border-white/[0.06] hover:border-white/[0.14] hover:bg-white/[0.02] rounded-2xl transition-colors group/fila"
    >
      <button
        type="button"
        onClick={(e) => handleDelete(book.id, e)}
        aria-label={`Remover ${book.title}`}
        className="absolute top-2.5 right-2.5 z-20 p-1.5 bg-surface text-zinc-500 hover:text-red-400 hover:bg-red-500/15 rounded-lg border border-white/[0.06] opacity-100 lg:opacity-0 lg:group-hover/fila:opacity-100 transition-opacity cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>

      <div className="w-12 h-[72px] bg-zinc-900 rounded-xl overflow-hidden shrink-0 border border-white/[0.08]">
        <SmartBookCover
          url={book.coverUrl}
          title={book.title}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="flex flex-col flex-grow min-w-0 pr-6">
        <h3 className="font-semibold text-sm text-zinc-100 truncate group-hover/fila:text-white">
          <Link to={`/reading/${book.id}`}>{book.title}</Link>
        </h3>
        <p className="text-xs text-zinc-500 truncate mb-2">
          {book.author || "Autor desconhecido"}
          {book.totalPages > 0 ? ` • ${book.totalPages} págs` : ""}
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => updateStatusMutation.mutate({ bookId: book.id, status: "READING" })}
            disabled={updateStatusMutation.isPending}
            aria-label={"Iniciar leitura de " + book.title}
            className="text-[11px] font-medium text-zinc-200 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <BookOpen className="w-3 h-3 text-emerald-400" /> Iniciar
          </button>
          <button
            type="button"
            onClick={() => updateStatusMutation.mutate({ bookId: book.id, status: "READ" })}
            aria-label={"Já li " + book.title}
            disabled={updateStatusMutation.isPending}
            className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/20 px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-3 h-3" /> Já li
          </button>
        </div>
      </div>
    </article>
  );

  const renderReadCard = (book: Book) => {
    const finishedYear = book.finishedAt
      ? new Date(book.finishedAt).getFullYear()
      : null;

    return (
      <article
        key={book.id}
        className="os-finished-book group/book relative aspect-[2/3] bg-canvas rounded-2xl border border-white/[0.07] hover:border-emerald-500/35 overflow-hidden transition-all block shadow-md"
      >
        <Link to={`/reading/${book.id}`} aria-label={"Abrir livro " + book.title} className="block h-full">
          <SmartBookCover
            url={book.coverUrl}
            title={book.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover/book:scale-105"
          />

          {/* Subtle bottom gradient with title & year */}
          <div className="os-book-caption absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent p-2.5 pt-10">
            <p className="text-xs font-semibold text-white line-clamp-2 leading-tight">
              {book.title}
            </p>
            <div className="flex items-center justify-between gap-1 mt-1">
              <span className="text-[10px] text-zinc-400 truncate">
                {book.author || ""}
              </span>
              {finishedYear && (
                <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                  {finishedYear}
                </span>
              )}
            </div>
          </div>

          {/* Top-right rating badge */}
          <div
            className={`absolute top-2 right-2 px-1.5 h-5 rounded-md flex items-center justify-center border text-[10px] font-semibold ${
              book.rating
                ? "bg-zinc-950/85 border-amber-500/35 text-amber-300"
                : "bg-zinc-950/80 border-white/[0.1] text-emerald-400"
            }`}
          >
            {book.rating ? (
              <span className="flex items-center gap-0.5 tabular-nums">
                {Number(book.rating).toFixed(1)}
                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
              </span>
            ) : (
              <CheckCircle2 className="w-3 h-3" />
            )}
          </div>
        </Link>

        {/* Delete button on hover */}
        <button
          type="button"
          onClick={(e) => handleDelete(book.id, e)}
          aria-label={`Remover ${book.title}`}
          className="absolute top-2 left-2 p-1.5 bg-zinc-950/85 text-zinc-400 hover:text-red-400 rounded-lg border border-white/[0.1] opacity-100 lg:opacity-0 lg:group-hover/book:opacity-100 transition-opacity cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </article>
    );
  };

  return (
    <>
      <PageHeader
        eyebrow="Biblioteca"
        accent="emerald"
        icon={<BookOpen className="w-4 h-4" />}
        title="Minha estante"
        actions={(
        <div className="os-shelf-actions flex gap-2">
          <button
            type="button"
            onClick={() => { addBookMutation.reset(); setIsAddModalOpen(true); }}
            className="whitespace-nowrap py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Adicionar livro
          </button>

          <button
            type="button"
            onClick={() => { updateStatusMutation.reset(); setIsPickerOpen(true); }}
            disabled={allWantToRead.length === 0}
            className="whitespace-nowrap py-2.5 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-zinc-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Dices className="w-4 h-4 text-emerald-400" />
            Sortear livro
            {allWantToRead.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-[10px] font-mono text-zinc-300">
                {allWantToRead.length}
              </span>
            )}
          </button>
        </div>
        )}
      />
    <div className="os-shelf w-full flex flex-col gap-4">
        <div className="os-goal os-panel px-4 py-3 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
                {goalPercent >= 100 ? (
                  <Trophy className="w-5 h-5 text-amber-400" />
                ) : (
                  <Target className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-white">
                    Meta de {currentYear}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 tabular-nums">
                    {goalPercent}%
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {remainingForGoal === 0
                    ? `Meta atingida! Você concluiu ${booksReadThisYear} livros em ${currentYear}.`
                    : `${booksReadThisYear} de ${targetBooks} livros concluídos • faltam ${remainingForGoal}`}
                </p>
              </div>
            </div>

            {isEditingGoal ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  aria-label="Meta anual de livros"
                  min={1}
                  max={365}
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  className="w-16 bg-zinc-950 border border-white/[0.15] rounded-xl px-2 py-1 text-xs font-mono text-white text-center focus:outline-none focus:border-emerald-500/60"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const parsed = parseInt(goalInput, 10);
                      if (parsed > 0) {
                        updateGoalMutation.mutate({ year: currentYear, targetBooks: parsed });
                      }
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseInt(goalInput, 10);
                    if (parsed > 0) {
                      updateGoalMutation.mutate({ year: currentYear, targetBooks: parsed });
                    }
                  }}
                  className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingGoal(false)}
                  className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGoalInput(String(targetBooks));
                  setIsEditingGoal(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                <Edit2 className="w-3 h-3" /> Ajustar meta
              </button>
            )}
          </div>

          <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300 rounded-full transition-all duration-700"
              style={{ width: `${goalPercent}%` }}
            />
          </div>
        </div>


      {/* Filter & Sort Controls for YOUR Library */}
      <div className="os-shelf-options flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="os-shelf-search flex items-center gap-2.5 flex-1 min-w-0">
          <CollectionSearch className="w-full sm:max-w-xs" label="Filtrar minha estante"
            clearLabel="Limpar filtro" onFilter={setShelfSearch} />

          <ShelfSort value={sortBy} onChange={setSortBy} />
        </div>

        <div className="os-sections">
          <FilterPill
            accent="emerald"
            active={activeFilter === "ALL"}
            onClick={() => setActiveFilter("ALL")}
          >
            Todos ({filteredLibrary.length})
          </FilterPill>
          <FilterPill
            accent="emerald"
            active={activeFilter === "READING"}
            onClick={() => setActiveFilter("READING")}
          >
            Lendo ({currentlyReading.length})
          </FilterPill>
          <FilterPill
            accent="emerald"
            active={activeFilter === "WANT_TO_READ"}
            onClick={() => setActiveFilter("WANT_TO_READ")}
          >
            Quero Ler ({wantToRead.length})
          </FilterPill>
          <FilterPill
            accent="emerald"
            active={activeFilter === "READ"}
            onClick={() => setActiveFilter("READ")}
          >
            Finalizados ({read.length})
          </FilterPill>
        </div>
      </div>

      {/* Shelves */}
      {activeFilter === "ALL" ? (
        <div className="space-y-6">
          {/* Lendo Agora (Full-width Editorial Cards) */}
          <SurfacePanel
            accent="emerald"
            title="Lendo Agora"
            icon={<BookOpen className="w-4 h-4 text-emerald-400" />}
            action={
              <span className="text-xs font-mono text-zinc-500 tabular-nums">
                {currentlyReading.length}
              </span>
            }
          >
            {loadingLibrary ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <ReadingSkeleton />
                <ReadingSkeleton />
              </div>
            ) : currentlyReading.length > 0 ? (
              <div className={currentlyReading.length === 1 ? "grid min-w-0" : "grid grid-cols-1 lg:grid-cols-2 gap-4"}>
                <BatchedItems resetOn={batchKey} items={currentlyReading} label="livros" size={8}>{renderReadingCard}</BatchedItems>
              </div>
            ) : (
              <EmptyState
                icon={<BookOpen className="w-5 h-5" />}
                title="Nenhum livro em andamento"
                description="Inicie um livro da sua fila, sorteie o próximo ou adicione um novo livro."
              />
            )}
          </SurfacePanel>

          {/* Quero Ler + Finalizados */}
          <div className="os-library-pair grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <SurfacePanel
                title="Fila de Leitura"
                icon={<Bookmark className="w-4 h-4 text-zinc-400" />}
                action={
                  <div className="flex items-center gap-2">
                    {allWantToRead.length > 1 && (
                      <button
                        type="button"
                        onClick={() => { updateStatusMutation.reset(); setIsPickerOpen(true); }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-[11px] font-medium text-emerald-300 transition-colors cursor-pointer"
                      >
                        <Dices className="w-3 h-3" /> Sortear
                      </button>
                    )}
                    <span className="text-xs font-mono text-zinc-500 tabular-nums">
                      {wantToRead.length}
                    </span>
                  </div>
                }
              >
                <div className="os-book-queue-list flex flex-col gap-2.5 pr-1">
                  {loadingLibrary ? (
                    <ReadingSkeleton />
                  ) : wantToRead.length > 0 ? (
                    <BatchedItems resetOn={batchKey} items={wantToRead} label="livros" size={16}>{renderWantToReadCard}</BatchedItems>
                  ) : (
                    <EmptyState
                      icon={<Bookmark className="w-5 h-5" />}
                      title="Fila vazia"
                      description="Adicione livros que você pretende ler em breve."
                    />
                  )}
                </div>
              </SurfacePanel>
            </div>

            <div className="lg:col-span-7">
              <SurfacePanel
                title="Finalizados"
                icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                action={
                  <span className="text-xs font-mono text-zinc-500 tabular-nums">
                    {read.length}
                  </span>
                }
              >
                {loadingLibrary ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="aspect-[2/3] bg-white/[0.04] animate-pulse rounded-2xl"
                      />
                    ))}
                  </div>
                ) : read.length > 0 ? (
                  <div className="os-finished-wrap">
                    <div className="os-finished-grid" tabIndex={0} role="region" aria-label="Livros finalizados">
                      <BatchedItems resetOn={batchKey} items={read} label="livros" size={24}>{renderReadCard}</BatchedItems>
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    icon={<CheckCircle2 className="w-5 h-5" />}
                    title="Nenhum livro finalizado"
                    description="Quando concluir um livro, ele aparecerá aqui na sua coleção."
                  />
                )}
              </SurfacePanel>
            </div>
          </div>
        </div>
      ) : activeFilter === "READING" ? (
        <SurfacePanel
          accent="emerald"
          title="Lendo Agora"
          icon={<BookOpen className="w-4 h-4 text-emerald-400" />}
        >
          {currentlyReading.length > 0 ? (
            <div className={currentlyReading.length === 1 ? "grid min-w-0" : "grid grid-cols-1 lg:grid-cols-2 gap-4"}>
              <BatchedItems resetOn={batchKey} items={currentlyReading} label="livros" size={8}>{renderReadingCard}</BatchedItems>
            </div>
          ) : (
            <EmptyState
              icon={<BookOpen className="w-5 h-5" />}
              title="Nenhum livro em andamento"
            />
          )}
        </SurfacePanel>
      ) : activeFilter === "WANT_TO_READ" ? (
        <SurfacePanel
          title="Fila de Leitura"
          icon={<Bookmark className="w-4 h-4" />}
          action={
            allWantToRead.length > 1 ? (
              <button
                type="button"
                onClick={() => { updateStatusMutation.reset(); setIsPickerOpen(true); }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/25 text-xs font-semibold text-emerald-300 transition-colors cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5" /> Sortear próximo
              </button>
            ) : null
          }
        >
          {wantToRead.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <BatchedItems resetOn={batchKey} items={wantToRead} label="livros" size={16}>{renderWantToReadCard}</BatchedItems>
            </div>
          ) : (
            <EmptyState
              icon={<Bookmark className="w-5 h-5" />}
              title="Fila de leitura vazia"
            />
          )}
        </SurfacePanel>
      ) : (
        <SurfacePanel
          title="Finalizados"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
        >
          {read.length > 0 ? (
            <div className="os-finished-wrap">
              <div className="os-finished-grid" tabIndex={0} role="region" aria-label="Livros finalizados">
                <BatchedItems resetOn={batchKey} items={read} label="livros" size={24}>{renderReadCard}</BatchedItems>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<CheckCircle2 className="w-5 h-5" />}
              title="Nenhum livro finalizado"
            />
          )}
        </SurfacePanel>
      )}

      <ReadingStatsSection />

      <ReadingRecap currentYear={currentYear} books={library} loading={loadingLibrary} failed={libraryFailed} />

      {/* Modals */}
      {isPickerOpen && (
        <Suspense fallback={<span role="status" className="sr-only">Abrindo sorteio…</span>}>
          <NextBookPickerModal
            onClose={() => setIsPickerOpen(false)}
            wantToReadBooks={allWantToRead}
            isStarting={updateStatusMutation.isPending}
            failed={updateStatusMutation.isError}
            onStartReading={book => updateStatusMutation.mutate({ bookId: book.id, status: "READING" })}
          />
        </Suspense>
      )}

      {isAddModalOpen && (
        <Suspense fallback={<span role="status" className="sr-only">Abrindo busca de livros…</span>}>
          <AddBookModal
            onClose={() => setIsAddModalOpen(false)}
            isAdding={addBookMutation.isPending}
            failed={addBookMutation.isError}
            onAddBook={(book, initialStatus, onSuccess) =>
              addBookMutation.mutate({ book, initialStatus }, { onSuccess })}
          />
        </Suspense>
      )}
    </div>
    </>
  );
}

const sortLabels = {
  recent: "Mais recentes", rating: "Maior nota", title: "Título (A–Z)",
  shortest: "Menos páginas", longest: "Mais páginas",
} satisfies Record<SortOption, string>;

function ShelfSort({value, onChange}: {value: SortOption; onChange: (value: SortOption) => void}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({preventScroll:true});
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  function close() {
    setOpen(false);
    trigger.current?.focus({preventScroll:true});
  }
  return <div ref={root} className="os-sort relative shrink-0"
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => {
      if (e.key === "Escape" && open) { e.stopPropagation(); close(); }
      if (!["ArrowDown","ArrowUp","Home","End"].includes(e.key)) return;
      e.preventDefault();
      if (!open) return setOpen(true);
      const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = e.key === "Home" ? 0 : e.key === "End" ? items.length-1 :
        (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }}>
    <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open}
      aria-label={"Ordenar estante por " + sortLabels[value]} onClick={() => setOpen(!open)}
      className="flex items-center justify-center gap-2 rounded-xl px-3 text-sm">
      <ArrowUpDown size={16}/><span>{sortLabels[value]}</span><ChevronDown size={15}/>
    </button>
    {open && <div role="menu" aria-label="Ordenar estante" className="absolute right-0 top-full mt-2 z-30 rounded-xl shadow-xl p-1.5 w-48">
      {(Object.keys(sortLabels) as SortOption[]).map(key =>
        <button key={key} type="button" role="menuitemradio" aria-checked={key === value} tabIndex={-1}
          className="flex items-center justify-between rounded-lg px-3 w-full text-sm"
          onClick={() => { onChange(key); close(); }}>
          {sortLabels[key]}{key === value && <Check size={16}/>}
        </button>)}
    </div>}
  </div>;
}

function ReadingRecap({currentYear, books, loading, failed}: {
  currentYear: number; books: Book[]; loading: boolean; failed: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState(1);
  const year = currentYear - offset;
  const goal = useQuery({
    queryKey: ["reading-goal", year],
    queryFn: () => readingApi.getReadingGoal(year),
    enabled: open,
    staleTime: 600000,
  });
  const finished = useMemo(() => open ? books.filter(book =>
    book.status === "READ" && book.finishedAt?.startsWith(year + "-")
  ).sort((a,b) => (b.finishedAt ?? "").localeCompare(a.finishedAt ?? "")) : [], [open, books, year]);
  const target = goal.data?.targetBooks;
  const count = finished.length;
  const months = Array<number>(12).fill(0);
  for (const book of finished) months[Number(book.finishedAt?.slice(5,7)) - 1]++;
  const peak = Math.max(1, ...months);
  return (
    <section className="os-panel os-recap overflow-hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex items-center gap-2 w-full px-4 py-4 text-sm font-semibold cursor-pointer hover:bg-white/5">
        <Trophy size={17} className="text-amber-400" />
        Retrospectiva {year}
        <ChevronDown size={16} className={open ? "ml-auto rotate-180" : "ml-auto"} />
      </button>
      {open && <div className="os-recap-body">
        <div className="os-recap-summary">
          <div className="flex items-center justify-between gap-2">
            <button type="button" disabled={year <= 2001} onClick={() => setOffset(offset + 1)}>← {year - 1}</button>
            <strong className="text-lg tabular-nums">{year}</strong>
            <button type="button" disabled={offset === 1} onClick={() => setOffset(offset - 1)}>{year + 1} →</button>
          </div>
          {failed ? <p role="alert">Não foi possível carregar a estante.</p> : loading ?
            <p role="status">Carregando leituras…</p> : <>
            <div aria-live="polite">
              <h3 aria-label={count + (count === 1 ? " livro concluído em " : " livros concluídos em ") + year}>
                <strong className="block text-4xl tracking-tight tabular-nums">{count}</strong>
                {count === 1 ? " livro concluído" : " livros concluídos"} em {year}
              </h3>
              {goal.isError ? <button type="button" onClick={() => void goal.refetch()}>Falha ao consultar a meta. Tentar novamente</button> :
                !target ? <p>Consultando meta…</p> : <>
                  <div className="mt-4 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-400" style={{width:Math.min(100,count/target*100)+"%"}} />
                  </div>
                  <p className="mt-2 text-sm">{goal.data?.configured === false ? "Meta padrão" : "Meta"} de {target} {target === 1 ? "livro" : "livros"}</p>
                  <p className={count >= target ? "text-emerald-400 font-semibold" : "text-zinc-400"}>
                    {count === target ? "Meta atingida" : count > target ? "Meta superada em " + (count-target) : "Meta não atingida"} ({Math.round(count/target*100)}%)
                  </p>
                </>}
            </div>
            {count > 0 && <figure>
              <figcaption className="text-xs font-medium">Conclusões por mês</figcaption>
              <div className="flex gap-1 mt-2">
                {["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"].map((label,i) =>
                  <div key={label} className="flex-1 min-w-0 flex flex-col justify-end items-center text-[10px] tabular-nums">
                    <span>{months[i] || ""}</span>
                    <div className="w-3/5 rounded-t bg-emerald-400" style={{height:Math.max(2,months[i]/peak*44),opacity:months[i]?1:0.16}} />
                    <span className="mt-1 text-zinc-400">{label}</span>
                  </div>)}
              </div>
            </figure>}
          </>}
        </div>
        {!failed && !loading && <div className="min-w-0">
          <h3 className="font-semibold mb-2">Livros finalizados</h3>
          {count ? <ol className="os-recap-books" aria-label="Livros da retrospectiva" tabIndex={0}>
            {finished.map(book => <li key={book.id} className="min-w-0">
              <Link to={`/reading/${book.id}`} className="flex items-center gap-3 p-2 rounded-xl">
                <div className="w-10 h-14 rounded overflow-hidden shrink-0">
                  <SmartBookCover url={book.coverUrl} title={book.title} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-medium" title={book.title}>{book.title}</p>
                  <p className="truncate text-xs text-zinc-400 mt-1">{book.author}</p>
                </div>
                <time className="ml-auto text-xs tabular-nums text-zinc-400" dateTime={book.finishedAt}>{book.finishedAt?.slice(5,10).split("-").reverse().join("/")}</time>
              </Link>
            </li>)}
          </ol> : <p>Nenhum livro concluído em {year}.</p>}
          <p className="text-xs text-zinc-400 mt-3">Inclui apenas livros da estante com data de conclusão em {year}.</p>
        </div>}
      </div>}
    </section>
  );
}
