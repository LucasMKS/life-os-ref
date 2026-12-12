"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Feather,
  Flag,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from "lucide-react";

type CriterionAnswer = number | "na" | null;

const BOOK_CRITERIA = [
  {
    id: "writing",
    label: "Escrita & Fluidez",
    shortLabel: "Escrita",
    description: "Estilo do autor, clareza e ritmo da leitura",
    icon: Feather,
  },
  {
    id: "content",
    label: "História / Conteúdo",
    shortLabel: "Conteúdo",
    description: "Enredo, profundidade ou qualidade das ideias",
    icon: BookOpen,
  },
  {
    id: "characters",
    label: "Personagens / Exemplos",
    shortLabel: "Personagens",
    description: "Desenvolvimento, carisma ou casos práticos",
    icon: Users,
  },
  {
    id: "originality",
    label: "Originalidade",
    shortLabel: "Originalidade",
    description: "Personalidade própria, criatividade e frescor",
    icon: Lightbulb,
  },
  {
    id: "ending",
    label: "Desfecho / Conclusão",
    shortLabel: "Desfecho",
    description: "O encerramento fez jus ao restante do livro?",
    icon: Flag,
  },
  {
    id: "impact",
    label: "Impacto & Envolvimento",
    shortLabel: "Impacto",
    description: "O quanto te prendeu, emocionou ou ficou na cabeça",
    icon: Flame,
  },
] as const;

const SCORE_OPTIONS = [0, 1, 2, 3, 4, 5];

const getBookVerdict = (score: number) => {
  if (score <= 0)
    return { label: "Responda ao menos 1 critério", cls: "bg-zinc-800 text-zinc-400 border-zinc-700" };
  if (score >= 4.5)
    return { label: "Favorito / Obra-prima", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
  if (score >= 4.0)
    return { label: "Excelente", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
  if (score >= 3.5)
    return { label: "Muito bom", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" };
  if (score >= 2.5)
    return { label: "Bom / Mediano", cls: "bg-zinc-700/50 text-zinc-200 border-zinc-600/60" };
  return { label: "Fraco", cls: "bg-orange-500/15 text-orange-300 border-orange-500/30" };
};

interface BookRatingQuestionnaireModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookTitle: string;
  onApply: (roundedScore5: number, summaryText: string | null) => void;
}

export function BookRatingQuestionnaireModal({
  isOpen,
  onClose,
  bookTitle,
  onApply,
}: BookRatingQuestionnaireModalProps) {
  const [answers, setAnswers] = useState<Record<string, CriterionAnswer>>({});
  const [includeSummary, setIncludeSummary] = useState(false);

  const calc = useMemo(() => {
    let sum = 0;
    let count = 0;
    let skipped = 0;

    for (const c of BOOK_CRITERIA) {
      const val = answers[c.id];
      if (typeof val === "number") {
        sum += val;
        count++;
      } else if (val === "na") {
        skipped++;
      }
    }

    if (count === 0) {
      return { count, skipped, raw: null as number | null, rounded: null as number | null };
    }

    // Média aritmética simples (sem pesos), arredondada para passos de 0.5 (escala 0.5 a 5.0)
    const raw = sum / count;
    const rounded = Math.min(5, Math.max(0.5, Math.round(raw * 2) / 2));
    return { count, skipped, raw, rounded };
  }, [answers]);

  if (!isOpen) return null;

  const verdict = getBookVerdict(calc.rounded ?? 0);

  const handleApply = () => {
    if (calc.rounded === null) return;
    let summary: string | null = null;
    if (includeSummary) {
      const parts = BOOK_CRITERIA.filter((c) => typeof answers[c.id] === "number").map(
        (c) => `${c.shortLabel}: ${answers[c.id]}/5`,
      );
      summary = `Avaliação por critérios: ${parts.join(" • ")}`;
    }
    onApply(calc.rounded, summary);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl bg-[#0e0e11] border border-white/[0.08] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> Questionário de Leitura (média simples)
            </div>
            <h3 className="text-base font-bold text-white truncate mt-0.5">
              {bookTitle}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {(calc.count > 0 || calc.skipped > 0) && (
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Limpar
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        {/* Criteria */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-2.5">
          <p className="text-xs text-zinc-400 leading-relaxed mb-1">
            Dê uma nota de <span className="text-zinc-200 font-semibold">0 a 5</span> para cada aspecto (todos com peso igual). Pule qualquer item que não se aplique com <span className="text-zinc-200 font-semibold">N/A</span>.
          </p>

          {BOOK_CRITERIA.map((criterion) => {
            const Icon = criterion.icon;
            const currentVal = answers[criterion.id] ?? null;
            const isSkipped = currentVal === "na";

            return (
              <div
                key={criterion.id}
                className={`rounded-2xl border p-3 sm:p-3.5 transition-all ${
                  isSkipped
                    ? "bg-zinc-900/25 border-white/[0.04] opacity-60"
                    : typeof currentVal === "number"
                      ? "bg-zinc-900/75 border-emerald-500/25"
                      : "bg-zinc-900/45 border-white/[0.06]"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                        typeof currentVal === "number"
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                          : "bg-zinc-800/70 border-white/[0.05] text-zinc-400"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-zinc-100 leading-tight block">
                        {criterion.label}
                      </span>
                      <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                        {criterion.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 self-end sm:self-center">
                    {SCORE_OPTIONS.map((val) => {
                      const selected = currentVal === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [criterion.id]: selected ? null : val,
                            }))
                          }
                          className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                            selected
                              ? "bg-amber-400 text-zinc-950 border-amber-300 shadow-md shadow-amber-500/20 scale-105"
                              : "bg-zinc-950/80 text-zinc-400 border-white/[0.06] hover:border-amber-400/40 hover:text-zinc-100"
                          }`}
                        >
                          {val}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({
                          ...prev,
                          [criterion.id]: isSkipped ? null : "na",
                        }))
                      }
                      className={`ml-0.5 px-2 h-8 rounded-xl text-[11px] font-semibold transition-all cursor-pointer border ${
                        isSkipped
                          ? "bg-zinc-700 text-white border-zinc-500"
                          : "bg-zinc-950/60 text-zinc-500 border-white/[0.05] hover:text-zinc-300"
                      }`}
                    >
                      N/A
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-zinc-900/40 border border-white/[0.06] cursor-pointer select-none mt-2">
            <button
              type="button"
              role="checkbox"
              aria-checked={includeSummary}
              onClick={() => setIncludeSummary(!includeSummary)}
              className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                includeSummary
                  ? "bg-emerald-600 border-emerald-500 text-white"
                  : "bg-zinc-950 border-zinc-700 text-transparent"
              }`}
            >
              <Check className="w-3 h-3 stroke-[3]" />
            </button>
            <div className="min-w-0">
              <span className="text-xs font-medium text-zinc-200 block">
                Inserir resumo dos critérios na resenha
              </span>
              <span className="text-[11px] text-zinc-500 block mt-0.5">
                Preenche o detalhamento na caixa de resenha para você revisar antes de salvar.
              </span>
            </div>
          </label>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-white/[0.08] bg-[#0e0e11] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-baseline gap-1 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <span className="text-2xl font-black text-amber-400 tabular-nums leading-none">
                {calc.rounded !== null ? calc.rounded.toFixed(1) : "—"}
              </span>
              <span className="text-[11px] font-semibold text-zinc-500">/5.0</span>
            </div>
            <div className="min-w-0">
              <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${verdict.cls}`}>
                {verdict.label}
              </span>
              {calc.raw !== null && calc.rounded !== null && Math.abs(calc.raw - calc.rounded) >= 0.05 && (
                <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                  Média exata: {calc.raw.toFixed(2)} → {calc.rounded.toFixed(1)}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleApply}
            disabled={calc.rounded === null}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-semibold transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4" />
            {calc.rounded !== null ? `Aplicar Nota (${calc.rounded.toFixed(1)} ★)` : "Aplicar Nota"}
          </button>
        </div>
      </div>
    </div>
  );
}
