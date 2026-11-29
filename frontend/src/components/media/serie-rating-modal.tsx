"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clapperboard,
  Flame,
  Layers,
  MessageSquare,
  Minus,
  Music,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Tv,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { radarApi } from "@/lib/api";

interface SerieRatingModalProps {
  isOpen: boolean;
  onClose: () => void;
  serieId: string;
  title: string;
  posterUrl?: string | null;
  genres?: string[];
  initialRating?: number;
  initialRewatchCount?: number;
  completionContext?: string;
  onSuccess?: () => void;
}

type CriterionAnswer = number | "na" | null;
type QuestionnaireAnswers = Record<string, CriterionAnswer>;

const normalizeGenre = (genre: string): string =>
  genre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

const getSerieCriteriaForGenres = (genres?: string[]) => {
  const weights: Record<string, number> = {
    story: 3,
    entertainment: 3,
    acting: 2,
    pacing: 2,
    visuals: 1,
    sound: 1,
  };

  const matchedGenres: string[] = [];
  let hasActingHeavy = false;
  let isDocumentary = false;

  if (genres && genres.length > 0) {
    for (const rawGenre of genres) {
      const g = normalizeGenre(rawGenre);
      let matched = false;

      if (g.includes("music")) {
        weights.sound = Math.max(weights.sound, 3);
        matched = true;
      } else if (g.includes("animac") || g.includes("animat")) {
        weights.visuals = Math.max(weights.visuals, 3);
        matched = true;
      } else if (
        g.includes("ficcao") ||
        g.includes("sci-fi") ||
        g.includes("science fiction") ||
        g.includes("fantasia") ||
        g.includes("fantasy")
      ) {
        weights.visuals = Math.max(weights.visuals, 2);
        matched = true;
      } else if (g.includes("acao") || g.includes("action") || g.includes("aventura") || g.includes("adventure")) {
        weights.visuals = Math.max(weights.visuals, 2);
        weights.pacing = Math.max(weights.pacing, 3);
        matched = true;
      } else if (g.includes("terror") || g.includes("horror") || g.includes("suspense") || g.includes("thriller")) {
        weights.sound = Math.max(weights.sound, 2);
        weights.pacing = Math.max(weights.pacing, 3);
        matched = true;
      } else if (
        g.includes("drama") ||
        g.includes("crime") ||
        g.includes("misterio") ||
        g.includes("mystery") ||
        g.includes("romance")
      ) {
        weights.acting = Math.max(weights.acting, 3);
        hasActingHeavy = true;
        matched = true;
      } else if (g.includes("comedia") || g.includes("comedy")) {
        weights.pacing = Math.max(weights.pacing, 3);
        matched = true;
      } else if (g.includes("document")) {
        weights.pacing = Math.max(weights.pacing, 3);
        isDocumentary = true;
        matched = true;
      }

      if (matched && !matchedGenres.includes(rawGenre)) {
        matchedGenres.push(rawGenre);
      }
    }

    if (isDocumentary && !hasActingHeavy) {
      weights.acting = 1;
    }
  }

  const criteria = [
    {
      id: "story",
      label: "Roteiro & História",
      shortLabel: "Roteiro",
      description: "Enredo, diálogos e desenvolvimento",
      weight: weights.story,
      icon: BookOpen,
    },
    {
      id: "entertainment",
      label: "Entretenimento & Impacto",
      shortLabel: "Impacto",
      description: "O quanto te prendeu, emocionou ou marcou",
      weight: weights.entertainment,
      icon: Flame,
    },
    {
      id: "acting",
      label: "Atuações & Personagens",
      shortLabel: "Atuações",
      description: "Elenco, química e carisma",
      weight: weights.acting,
      icon: Users,
    },
    {
      id: "pacing",
      label: "Consistência",
      shortLabel: "Consistência",
      description: "Equilíbrio entre episódios e temporadas",
      weight: weights.pacing,
      icon: Layers,
    },
    {
      id: "visuals",
      label: "Visual & Direção",
      shortLabel: "Visual",
      description: "Fotografia, efeitos e direção de arte",
      weight: weights.visuals,
      icon: Clapperboard,
    },
    {
      id: "sound",
      label: "Trilha Sonora & Som",
      shortLabel: "Trilha",
      description: "Músicas, ambientação e mixagem",
      weight: weights.sound,
      icon: Music,
    },
  ];

  return { criteria, matchedGenres };
};

const SCORE_OPTIONS = [0, 1, 2, 3, 4, 5];
const SUMMARY_PREFIX = "Avaliação por critérios:";

const getScoreVerdict = (score: number): { label: string; badgeClass: string } => {
  if (score <= 0) {
    return {
      label: "Selecione uma nota",
      badgeClass: "bg-zinc-800/80 text-zinc-400 border-zinc-700/60",
    };
  }
  if (score >= 9.5) {
    return {
      label: "Obra-prima",
      badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    };
  }
  if (score >= 8.5) {
    return {
      label: "Excelente",
      badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    };
  }
  if (score >= 7.5) {
    return {
      label: "Muito bom",
      badgeClass: "bg-purple-500/15 text-purple-300 border-purple-500/30",
    };
  }
  if (score >= 6.5) {
    return {
      label: "Bom",
      badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    };
  }
  if (score >= 5.0) {
    return {
      label: "Mediano",
      badgeClass: "bg-zinc-700/40 text-zinc-300 border-zinc-600/50",
    };
  }
  if (score >= 3.0) {
    return {
      label: "Fraco",
      badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/30",
    };
  }
  return {
    label: "Ruim",
    badgeClass: "bg-red-500/15 text-red-300 border-red-500/30",
  };
};

const mergeSummaryIntoComment = (currentComment: string, summary: string): string => {
  const trimmed = currentComment.trim();
  if (!trimmed) return summary;

  const lines = trimmed.split("\n");
  const existingIndex = lines.findIndex((line) => line.trim().startsWith(SUMMARY_PREFIX));
  if (existingIndex !== -1) {
    lines[existingIndex] = summary;
    return lines.join("\n");
  }
  return `${trimmed}\n\n${summary}`;
};

export function SerieRatingModal({
  isOpen,
  onClose,
  serieId,
  title,
  posterUrl,
  genres,
  initialRating = 0,
  initialRewatchCount = 0,
  completionContext,
  onSuccess,
}: SerieRatingModalProps) {
  const { criteria: serieCriteria, matchedGenres } = useMemo(
    () => getSerieCriteriaForGenres(genres),
    [genres],
  );
  const [rating, setRating] = useState(initialRating);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [rewatchCount, setRewatchCount] = useState(initialRewatchCount);
  const [submitting, setSubmitting] = useState(false);

  const [showQuestionnaire, setShowQuestionnaire] = useState(false);
  const [answers, setAnswers] = useState<QuestionnaireAnswers>({});
  const [includeSummary, setIncludeSummary] = useState(false);
  const [appliedFromQuestionnaire, setAppliedFromQuestionnaire] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRating(initialRating || 0);
      setComment("");
      setRewatchCount(initialRewatchCount || 0);
      setShowQuestionnaire(false);
      setAnswers({});
      setIncludeSummary(false);
      setAppliedFromQuestionnaire(false);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen, initialRating, initialRewatchCount]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showQuestionnaire) setShowQuestionnaire(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, showQuestionnaire, onClose]);

  const calculation = useMemo(() => {
    let weightedSum = 0;
    let totalWeight = 0;
    let answeredCount = 0;
    let skippedCount = 0;

    for (const c of serieCriteria) {
      const val = answers[c.id];
      if (typeof val === "number") {
        weightedSum += val * c.weight;
        totalWeight += c.weight;
        answeredCount++;
      } else if (val === "na") {
        skippedCount++;
      }
    }

    if (totalWeight === 0) {
      return { answeredCount, skippedCount, rawScore: null as number | null, roundedScore: null as number | null };
    }

    const rawScore = (weightedSum / (totalWeight * 5)) * 10;
    const roundedScore = Math.min(10, Math.max(0.5, Math.round(rawScore * 2) / 2));
    return { answeredCount, skippedCount, rawScore, roundedScore };
  }, [answers, serieCriteria]);

  if (!isOpen) return null;

  const handleManualRatingChange = (val: number) => {
    setRating(val);
    setAppliedFromQuestionnaire(false);
  };

  const handleApplyQuestionnaire = () => {
    if (calculation.roundedScore === null) return;
    setRating(calculation.roundedScore);
    setAppliedFromQuestionnaire(true);
    if (includeSummary) {
      const parts = serieCriteria.filter((c) => typeof answers[c.id] === "number").map(
        (c) => `${c.shortLabel}: ${answers[c.id]}/5`,
      );
      const summary = `${SUMMARY_PREFIX} ${parts.join(" • ")}`;
      setComment((prev) => mergeSummaryIntoComment(prev, summary));
    }
    setShowQuestionnaire(false);
    toast.success(`Nota ${calculation.roundedScore.toFixed(1)} aplicada! Revise e salve quando quiser.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating <= 0) {
      toast.error("Selecione uma nota válida maior que zero.");
      return;
    }

    setSubmitting(true);
    try {
      const posterPath = posterUrl?.includes("/t/p/")
        ? posterUrl.slice(posterUrl.indexOf("/t/p/") + 5).replace(/^[^/]+/, "")
        : posterUrl;

      await radarApi.rateSerie({
        serieId,
        rating,
        title,
        posterPath: posterPath || null,
        comment: comment.trim() || undefined,
        rewatchCount,
      });

      toast.success(`Nota ${rating.toFixed(1)}/10 salva para ${title} e sincronizada com o LMS Filmes!`);
      onSuccess?.();
      onClose();
    } catch {
      toast.error("Erro ao salvar avaliação da série.");
    } finally {
      setSubmitting(false);
    }
  };

  const displayRating = hoverRating !== null ? hoverRating : rating;
  const verdict = getScoreVerdict(displayRating);
  const qVerdict = getScoreVerdict(calculation.roundedScore ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative w-full ${
          showQuestionnaire ? "max-w-2xl" : "max-w-xl"
        } bg-[#0e0e11] border border-white/[0.08] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] max-h-[92dvh] flex flex-col overflow-hidden transition-[max-width] duration-200`}
      >
        {/* Header */}
        <div className="relative px-5 sm:px-6 pt-5 pb-4 border-b border-white/[0.07] overflow-hidden shrink-0">
          {posterUrl && (
            <div
              className="absolute inset-0 bg-cover bg-center scale-125 blur-2xl opacity-20 pointer-events-none"
              style={{ backgroundImage: `url(${posterUrl})` }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#0e0e11]/40 via-[#0e0e11]/85 to-[#0e0e11] pointer-events-none" />

          <div className="relative flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-16 sm:w-12 sm:h-[72px] rounded-xl overflow-hidden bg-zinc-900 border border-white/10 shadow-lg shrink-0 flex items-center justify-center">
                {posterUrl ? (
                  <img src={posterUrl} alt={title} className="w-full h-full object-cover" />
                ) : (
                  <Tv className="w-5 h-5 text-zinc-600" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-500/25">
                    <Tv className="w-3 h-3" /> Série
                  </span>
                  <span className="text-[11px] font-medium text-zinc-400">
                    {showQuestionnaire
                      ? "Questionário de Critérios"
                      : completionContext || (initialRating > 0 ? "Atualizar avaliação" : "Avaliar série")}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white leading-snug line-clamp-2">
                  {title}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0 self-start cursor-pointer"
              aria-label="Fechar modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {showQuestionnaire ? (
          <div className="flex flex-col flex-1 min-h-0">
            <div className="px-5 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-3 border-b border-white/[0.06]">
              <button
                type="button"
                onClick={() => setShowQuestionnaire(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar para avaliação
              </button>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-500 font-medium">
                  {calculation.answeredCount}/{serieCriteria.length} avaliados
                </span>
                {(calculation.answeredCount > 0 || calculation.skippedCount > 0) && (
                  <button
                    type="button"
                    onClick={() => setAnswers({})}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/80 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Limpar
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-2.5">
              <div className="flex flex-col gap-1.5 mb-1">
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Dê uma nota de <span className="text-zinc-200 font-semibold">0 a 5</span> para cada critério. Itens com peso maior influenciam mais na nota final; você pode pular qualquer item com <span className="text-zinc-200 font-semibold">N/A</span>.
                </p>
                {matchedGenres.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20 text-[11px] text-purple-300 font-medium">
                    <Sparkles className="w-3 h-3 text-purple-400 shrink-0" />
                    <span>Pesos adaptados para: {matchedGenres.join(", ")}</span>
                  </div>
                )}
              </div>

              {serieCriteria.map((criterion) => {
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
                          ? "bg-zinc-900/75 border-purple-500/25"
                          : "bg-zinc-900/45 border-white/[0.06]"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                            typeof currentVal === "number"
                              ? "bg-purple-500/15 border-purple-500/30 text-purple-300"
                              : "bg-zinc-800/70 border-white/[0.05] text-zinc-400"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-semibold text-zinc-100 leading-tight">
                              {criterion.label}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                                criterion.weight === 3
                                  ? "bg-purple-500/15 text-purple-300 border border-purple-500/25"
                                  : criterion.weight === 2
                                    ? "bg-zinc-800 text-zinc-300 border border-zinc-700/70"
                                    : "bg-zinc-900 text-zinc-500 border border-zinc-800"
                              }`}
                            >
                              Peso {criterion.weight}x
                            </span>
                          </div>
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
                      ? "bg-purple-600 border-purple-500 text-white"
                      : "bg-zinc-950 border-zinc-700 text-transparent"
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </button>
                <div className="min-w-0">
                  <span className="text-xs font-medium text-zinc-200 block">
                    Inserir resumo dos critérios no comentário
                  </span>
                  <span className="text-[11px] text-zinc-500 block mt-0.5">
                    Adiciona o detalhamento das notas na resenha para revisar antes de salvar.
                  </span>
                </div>
              </label>
            </div>

            <div className="px-5 sm:px-6 py-4 border-t border-white/[0.08] bg-[#0e0e11]/95 backdrop-blur-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-baseline gap-1 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    <span className="text-2xl font-black text-amber-400 tabular-nums leading-none">
                      {calculation.roundedScore !== null ? calculation.roundedScore.toFixed(1) : "—"}
                    </span>
                    <span className="text-[11px] font-semibold text-zinc-500">/10</span>
                  </div>
                  <div className="min-w-0">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${qVerdict.badgeClass}`}>
                      {calculation.roundedScore !== null ? qVerdict.label : "Responda ao menos 1 critério"}
                    </span>
                    {calculation.rawScore !== null &&
                      calculation.roundedScore !== null &&
                      Math.abs(calculation.rawScore - calculation.roundedScore) >= 0.05 && (
                        <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                          Exato: {calculation.rawScore.toFixed(1)} → {calculation.roundedScore.toFixed(1)}
                        </p>
                      )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleApplyQuestionnaire}
                  disabled={calculation.roundedScore === null}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-semibold transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  <Sparkles className="w-4 h-4" />
                  {calculation.roundedScore !== null
                    ? `Aplicar Nota (${calculation.roundedScore.toFixed(1)})`
                    : "Aplicar Nota"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {/* Rating Stage */}
              <div className="rounded-2xl bg-gradient-to-b from-zinc-900/75 to-zinc-900/35 border border-white/[0.07] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-baseline gap-1 px-3.5 py-2 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                      <span className="text-3xl sm:text-4xl font-black text-amber-400 tabular-nums leading-none">
                        {displayRating > 0 ? displayRating.toFixed(1) : "—"}
                      </span>
                      <span className="text-xs font-bold text-zinc-500">/10</span>
                    </div>

                    <div className="flex flex-col items-start gap-1 min-w-0">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${verdict.badgeClass}`}>
                        {verdict.label}
                      </span>
                      {appliedFromQuestionnaire && hoverRating === null && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-purple-300 font-medium">
                          <Sparkles className="w-3 h-3 text-purple-400" />
                          Calculada pelo questionário
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleManualRatingChange(Math.max(0.5, Number((rating - 0.5).toFixed(1))))}
                      className="h-9 px-2.5 rounded-xl bg-zinc-950/80 border border-white/[0.08] hover:border-purple-500/40 text-xs text-zinc-300 font-bold cursor-pointer"
                    >
                      -0.5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleManualRatingChange(Math.min(10, Number((rating + 0.5).toFixed(1))))}
                      className="h-9 px-2.5 rounded-xl bg-zinc-950/80 border border-white/[0.08] hover:border-purple-500/40 text-xs text-zinc-300 font-bold cursor-pointer"
                    >
                      +0.5
                    </button>
                  </div>
                </div>

                {/* 10-Star Bar */}
                <div className="flex justify-center">
                  <div className="flex items-center justify-between sm:justify-center gap-0.5 sm:gap-1.5 px-2.5 sm:px-4 py-2.5 rounded-2xl bg-zinc-950/70 border border-white/[0.05] w-full sm:w-auto overflow-x-auto">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((starVal) => {
                      const isFull = displayRating >= starVal;
                      const isHalf = !isFull && displayRating >= starVal - 0.5;
                      return (
                        <div
                          key={starVal}
                          className="relative w-6 h-6 sm:w-8 sm:h-8 flex items-center justify-center shrink-0 transition-transform hover:scale-110"
                        >
                          <Star className="w-6 h-6 sm:w-7 sm:h-7 text-zinc-800 pointer-events-none" />
                          {(isFull || isHalf) && (
                            <div
                              className="absolute inset-0 overflow-hidden pointer-events-none flex items-center"
                              style={{ width: isFull ? "100%" : "50%" }}
                            >
                              <Star className="w-6 h-6 sm:w-7 sm:h-7 text-amber-400 fill-amber-400 shrink-0" />
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => handleManualRatingChange(starVal - 0.5)}
                            onMouseEnter={() => setHoverRating(starVal - 0.5)}
                            onMouseLeave={() => setHoverRating(null)}
                            className="absolute inset-y-0 left-0 w-1/2 z-10 cursor-pointer"
                            title={`Nota ${starVal - 0.5}`}
                          />
                          <button
                            type="button"
                            onClick={() => handleManualRatingChange(starVal)}
                            onMouseEnter={() => setHoverRating(starVal)}
                            onMouseLeave={() => setHoverRating(null)}
                            className="absolute inset-y-0 right-0 w-1/2 z-10 cursor-pointer"
                            title={`Nota ${starVal}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Discreet Questionnaire Trigger */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.05]">
                  <span className="text-[11px] text-zinc-500">Em dúvida sobre qual nota dar?</span>
                  <button
                    type="button"
                    onClick={() => setShowQuestionnaire(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-purple-300 bg-purple-500/10 hover:bg-purple-500/15 border border-purple-500/20 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    {appliedFromQuestionnaire ? "Editar questionário" : "Calcular por critérios"}
                  </button>
                </div>
              </div>

              {/* Comment */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
                  <MessageSquare className="w-3.5 h-3.5 text-purple-400" />
                  Resenha / Comentário
                  <span className="text-zinc-500 font-normal">(Opcional)</span>
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="O que você achou desta série/temporada?"
                  rows={3}
                  className="w-full bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-3.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-purple-500/70 resize-none leading-relaxed"
                />
              </div>

              {/* Rewatch */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 bg-zinc-900/50 border border-white/[0.06] rounded-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                    <RotateCcw className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-200 leading-tight">Reassistido</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Sincronizado automaticamente com o LMS Filmes
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 bg-zinc-950/80 p-1 rounded-xl border border-white/[0.06] shrink-0">
                  <button
                    type="button"
                    onClick={() => setRewatchCount(Math.max(0, rewatchCount - 1))}
                    disabled={rewatchCount === 0}
                    className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-zinc-300 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center font-bold text-sm text-zinc-100 tabular-nums">
                    {rewatchCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRewatchCount(rewatchCount + 1)}
                    className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 border-t border-white/[0.07] bg-[#0e0e11]/95 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-zinc-400 hover:text-white rounded-xl cursor-pointer"
              >
                Agora não
              </button>
              <button
                type="submit"
                disabled={submitting || rating <= 0}
                className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-45 shadow-lg shadow-purple-600/20 cursor-pointer disabled:cursor-not-allowed"
              >
                {submitting ? "Salvando..." : "Salvar Avaliação"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
