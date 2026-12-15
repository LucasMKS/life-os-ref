"use client";

import { Calendar, Compass, Edit3, Trash2, ArrowLeft } from "lucide-react";
import { TripWeather } from "./TripWeather";
import { formatDateBR, getTripStatusInfo, parseSafeDate } from "./trip-dates";
import { useLocalDate } from "@/lib/hooks/use-clock";
import { Trip } from "@/lib/types";

interface TripHeaderProps {
  trip: Trip;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function TripHeader({
  trip,
  onBack,
  onEdit,
  onDelete,
}: TripHeaderProps) {
  const start = parseSafeDate(trip.startDate);
  const end = parseSafeDate(trip.endDate);
  const totalDays =
    start && end
      ? Math.round(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
      : 1;

  const status = getTripStatusInfo(trip, useLocalDate());

  return (
    <section className="rounded-2xl border border-white/[0.06] border-t-sky-500/40 bg-surface p-5 sm:p-6 mb-6">
      {/* Top action bar */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-zinc-300 hover:text-white font-medium text-xs transition-colors bg-white/[0.05] hover:bg-white/[0.1] px-3 py-2 rounded-xl border border-white/[0.08] cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Voltar para Viagens</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 hover:text-white text-xs font-medium border border-white/[0.08] transition-colors cursor-pointer"
            title="Editar informações da viagem"
          >
            <Edit3 size={13} />
            <span className="hidden sm:inline">Editar</span>
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/15 text-red-400 text-xs font-medium border border-red-500/20 transition-colors cursor-pointer"
            title="Excluir viagem"
          >
            <Trash2 size={13} />
            <span className="hidden sm:inline">Excluir</span>
          </button>
        </div>
      </div>

      {/* Main destination & weather */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border ${status.badgeClass}`}>
              {status.label}
            </span>
            <span className="text-[11px] font-medium text-zinc-400 bg-white/[0.04] px-2.5 py-1 rounded-lg border border-white/[0.06] flex items-center gap-1.5">
              <Calendar size={12} className="text-zinc-500" />
              {formatDateBR(trip.startDate)} – {formatDateBR(trip.endDate)} · {totalDays}{" "}
              {totalDays === 1 ? "dia" : "dias"}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Compass className="text-sky-400 w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
            <span className="truncate">{trip.destination || "Viagem"}</span>
          </h1>

          {trip.notes && (
            <p className="text-zinc-400 text-xs sm:text-sm max-w-2xl leading-relaxed line-clamp-2">
              {trip.notes}
            </p>
          )}
        </div>

        <TripWeather key={trip.destination} destination={trip.destination?.trim() ?? ""} />
      </div>
    </section>
  );
}
