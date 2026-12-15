import { formatDateBR, parseSafeDate, getTripStatusInfo } from "@/components/travel/trip-dates";
import { useLocalDate } from "@/lib/hooks/use-clock";
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { TripForm } from "@/components/travel/TripForm";
import { BatchedItems } from "@/components/ui/batched-items";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Calendar,
  Compass,
  ChevronRight,
  Edit3,
  Trash2,
  Clock,
  MapPin,
  ShoppingBag,
  Search,
  Plane,
  CheckCircle2,
} from "lucide-react";
import { travelApi } from "@/lib/api";
import { Trip } from "@/lib/types";
import {
  PageShell,
  PageHeader,
  StatCard,
  FilterPill,
  EmptyState,
} from "@/components/ui/page-shell";
import { toast } from "sonner";

type TripFilter = "ALL" | "UPCOMING" | "PAST";

function safeJsonArrayLength(rawInput: unknown): number {
  if (!rawInput) return 0;
  try {
    if (Array.isArray(rawInput)) return rawInput.length;
    if (typeof rawInput === "string") {
      const parsed = JSON.parse(rawInput);
      return Array.isArray(parsed) ? parsed.length : 0;
    }
  } catch {
    return 0;
  }
  return 0;
}

export default function TravelPage() {
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<TripFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals state
  const [isTripModalOpen, setIsTripModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  // 1. Fetch Trips List
  const { data: trips = [], isLoading } = useQuery<Trip[]>({
    queryKey: ["trips"],
    queryFn: travelApi.getTrips,
  });

  const today = useLocalDate();
  const stats = useMemo(() => {

    let upcomingOrActive = 0;
    let past = 0;
    let totalItinerary = 0;

    trips.forEach((t) => {
      const end = parseSafeDate(t.endDate);
      if (end && today > end) {
        past += 1;
      } else {
        upcomingOrActive += 1;
      }
      totalItinerary += Array.isArray(t.itinerary) ? t.itinerary.length : 0;
    });

    return {
      total: trips.length,
      upcomingOrActive,
      past,
      totalItinerary,
    };
  }, [trips, today]);

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trips.filter((trip) => {
      if (filter !== "ALL") {
        const end = parseSafeDate(trip.endDate);
        const past = Boolean(end && today > end);
        if (filter === "PAST" ? !past : past) return false;
      }
      if (q && !(trip.destination || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [trips, filter, searchQuery, today]);

  // Handlers - Trip CRUD
  const handleOpenTripModal = (trip: Trip | null = null) => {
    setEditingTrip(trip);
    setIsTripModalOpen(true);
  };

  const handleDeleteTrip = async (id: number) => {
    if (!confirm("Tem certeza que deseja excluir esta viagem?")) return;

    try {
      await travelApi.deleteTrip(id);
      toast.success("Viagem excluída.");
      queryClient.invalidateQueries({ queryKey: ["trips"] });
    } catch {
      toast.error("Erro ao deletar viagem.");
    }
  };

  return (
    <>
      <PageShell maxWidth="7xl">
        <PageHeader
          accent="sky"
          eyebrow="Planejamento"
          icon={<Compass size={14} />}
          title="Minhas viagens"
          subtitle="Organize roteiros diários, lugares para visitar, compras, hospedagem e mapa em um só lugar."
          actions={
            <button
              type="button"
              onClick={() => handleOpenTripModal()}
              className="inline-flex items-center justify-center gap-2 bg-zinc-100 text-zinc-950 hover:bg-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              <Plus size={16} strokeWidth={2.2} />
              <span>Nova viagem</span>
            </button>
          }
        />

        {/* Overview Stats */}
        {(isLoading || trips.length > 0) && (
          <div className="os-summary os-travel-summary mb-5">
            <StatCard
              accent="sky"
              label="Total de viagens"
              value={stats.total}
              icon={<Compass size={16} className="text-sky-400" />}
            />
            <StatCard
              accent="sky"
              label="Ativas e futuras"
              value={stats.upcomingOrActive}
              icon={<Plane size={16} className="text-sky-400" />}
            />
            <StatCard
              accent="sky"
              label="Realizadas"
              value={stats.past}
              icon={<CheckCircle2 size={16} className="text-emerald-400" />}
            />
            <StatCard
              accent="sky"
              label="Atividades no roteiro"
              value={stats.totalItinerary}
              icon={<Clock size={16} className="text-sky-400" />}
            />
          </div>
        )}

        {/* Filter & Search Bar */}
        {(isLoading || trips.length > 0) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div className="os-sections os-trip-filters">
              <FilterPill accent="sky" active={filter === "ALL"} onClick={() => setFilter("ALL")}>
                Todas ({stats.total})
              </FilterPill>
              <FilterPill accent="sky" active={filter === "UPCOMING"} onClick={() => setFilter("UPCOMING")}>
                Ativas e futuras ({stats.upcomingOrActive})
              </FilterPill>
              <FilterPill accent="sky" active={filter === "PAST"} onClick={() => setFilter("PAST")}>
                Realizadas ({stats.past})
              </FilterPill>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Buscar destino"
                placeholder="Buscar destino..."
                className="w-full bg-surface border border-white/[0.06] rounded-xl pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/20 transition-colors"
              />
            </div>
          </div>
        )}

        {/* Loader */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-52 rounded-2xl bg-surface border border-white/[0.06] animate-pulse"
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <EmptyState
            icon={<Compass size={26} />}
            title="Nenhuma viagem planejada ainda"
            description="Crie sua próxima viagem para começar a salvar pontos turísticos, montar o roteiro diário e gerenciar compras."
            action={
              <button
                type="button"
                onClick={() => handleOpenTripModal()}
                className="inline-flex items-center gap-2 bg-zinc-100 text-zinc-950 hover:bg-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                <Plus size={15} />
                <span>Adicionar Viagem</span>
              </button>
            }
          />
        ) : filteredTrips.length === 0 ? (
          <EmptyState
            icon={<Search size={24} />}
            title="Nenhuma viagem encontrada"
            description="Nenhuma viagem corresponde aos filtros aplicados."
            action={
              <button
                type="button"
                onClick={() => {
                  setFilter("ALL");
                  setSearchQuery("");
                }}
                className="bg-white/[0.05] text-zinc-200 border border-white/[0.08] hover:bg-white/[0.1] text-xs font-medium px-4 py-2 rounded-xl transition-colors cursor-pointer"
              >
                Limpar filtros
              </button>
            }
          />
        ) : (
          /* Grid de Viagens */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            <BatchedItems key={filter + searchQuery} items={filteredTrips} label="viagens" size={12}>
            {(trip) => {
              const status = getTripStatusInfo(trip, today);
              const isPast = status.state === "PAST";
              const parsedPlacesCount = safeJsonArrayLength(
                trip.placesJson ?? (trip as any).places_json
              );
              const parsedShoppingCount = safeJsonArrayLength(
                trip.shoppingJson ?? (trip as any).shopping_json
              );
              const itineraryCount = Array.isArray(trip.itinerary)
                ? trip.itinerary.length
                : 0;

              return (
                <article
                  key={trip.id}
                  className={`os-trip-card group relative rounded-2xl border p-5 transition-colors flex flex-col justify-between cursor-pointer bg-surface ${
                    isPast
                      ? "border-white/[0.05] opacity-75 hover:opacity-100 hover:border-white/[0.12]"
                      : "border-white/[0.06] hover:border-white/[0.14] hover:bg-raised"
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start gap-3">
                      <span
                        className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border ${status.badgeClass}`}
                      >
                        {status.label}
                      </span>

                      <div className="os-trip-tools flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenTripModal(trip)}
                          className="p-1.5 hover:bg-white/[0.08] rounded-lg text-zinc-400 hover:text-white transition-colors cursor-pointer"
                          title="Editar viagem"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTrip(trip.id)}
                          className="p-1.5 hover:bg-red-500/10 rounded-lg text-zinc-400 hover:text-red-400 transition-colors cursor-pointer"
                          title="Excluir viagem"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-lg font-bold text-white mt-4 leading-snug">
                      {trip.destination || "Destino sem nome"}
                    </h3>

                    <div className="flex items-center gap-2 text-zinc-400 text-xs mt-2 font-medium">
                      <Calendar size={13} className="text-zinc-500 shrink-0" />
                      <span>
                        {formatDateBR(trip.startDate)} – {formatDateBR(trip.endDate)}
                      </span>
                    </div>

                    {/* Quick Counters */}
                    <div className="flex flex-wrap gap-1.5 mt-4 pt-3.5 border-t border-white/[0.06] text-[11px] text-zinc-400">
                      <span className="flex items-center gap-1 bg-white/[0.04] px-2 py-0.5 rounded-md border border-white/[0.05]">
                        <Clock size={11} className="text-zinc-400" />
                        {itineraryCount} roteiro
                      </span>
                      <span className="flex items-center gap-1 bg-white/[0.04] px-2 py-0.5 rounded-md border border-white/[0.05]">
                        <MapPin size={11} className="text-zinc-400" />
                        {parsedPlacesCount} lugares
                      </span>
                      <span className="flex items-center gap-1 bg-white/[0.04] px-2 py-0.5 rounded-md border border-white/[0.05]">
                        <ShoppingBag size={11} className="text-zinc-400" />
                        {parsedShoppingCount} compras
                      </span>
                    </div>
                  </div>

                  <Link to={"/travel/" + trip.id} aria-label={"Abrir planejamento de " + (trip.destination || "viagem")}
                    className="mt-4 flex items-center justify-between w-full py-2 px-3 bg-white/[0.03] group-hover:bg-white/[0.07] border border-white/[0.05] rounded-xl text-xs font-medium text-zinc-300 group-hover:text-white transition-colors">
                    <span>Abrir planejamento</span>
                    <ChevronRight size={14} className="text-zinc-500 group-hover:text-white" />
                  </Link>
                </article>
              );
            }}
            </BatchedItems>
          </div>
        )}
      </PageShell>

      {/* ========================================================
         MODAL: NOVA / EDITAR VIAGEM
         ======================================================== */}
      {isTripModalOpen && (
        <TripForm editingTrip={editingTrip} onClose={() => setIsTripModalOpen(false)} />
      )}

    </>
  );
}
