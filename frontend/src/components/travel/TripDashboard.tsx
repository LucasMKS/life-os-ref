"use client";

import { lazy, Suspense, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import { travelApi } from "@/lib/api";
import {
  Trip,
  ItineraryItem,
  PlaceToVisit,
  ShoppingItem,
} from "@/lib/types";
import { Dialog } from "@/components/ui/dialog";
import { TripForm } from "./TripForm";
import { itineraryDays } from "./trip-dates";
import { TripHeader } from "@/components/travel/TripHeader";
import { TripTabsNav, TravelTabType } from "@/components/travel/TripTabsNav";
import { TripItineraryTab } from "@/components/travel/tabs/TripItineraryTab";
import { TripPlacesTab } from "@/components/travel/tabs/TripPlacesTab";
import { TripShoppingTab } from "@/components/travel/tabs/TripShoppingTab";
import { TripNotesTab } from "@/components/travel/tabs/TripNotesTab";
import { TripTransportHotelTab } from "@/components/travel/tabs/TripTransportHotelTab";
const TripMapTab = lazy(() => import("./tabs/TripMapTab").then(m => ({ default: m.TripMapTab })));
import { SurfacePanel, EmptyState } from "@/components/ui/page-shell";
import { toast } from "sonner";

// Parse JSON collections safely
const parseJsonCollection = <T,>(rawInput: unknown): T[] => {
  if (!rawInput) return [];
  try {
    let current: any = rawInput;
    if (typeof current === "string") {
      try {
        current = JSON.parse(current);
      } catch {}
    }
    if (typeof current === "string") {
      try {
        current = JSON.parse(current);
      } catch {}
    }
    if (current && typeof current === "object" && !Array.isArray(current)) {
      for (const key of Object.keys(current)) {
        const val = current[key];
        if (Array.isArray(val)) return val;
        if (typeof val === "string") {
          try {
            const inner = JSON.parse(val);
            if (Array.isArray(inner)) return inner;
          } catch {}
        }
      }
    }
    return Array.isArray(current) ? current : [];
  } catch {
    return [];
  }
};

interface TripDashboardProps {
  tripId: number;
}

export function TripDashboard({ tripId }: TripDashboardProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TravelTabType>("itinerary");

  // Modals state
  const [isTripModalOpen, setIsTripModalOpen] = useState(false);
  const [activityError, setActivityError] = useState("");

  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ItineraryItem | null>(null);
  const [isSavingActivity, setIsSavingActivity] = useState(false);

  // Active day string in Itinerary
  const [chosenDay, setSelectedDayStr] = useState<string | null>(null);

  // Form states - Activity
  const [actTitle, setActTitle] = useState("");
  const [actDateTime, setActDateTime] = useState("");
  const [actLocationName, setActLocationName] = useState("");
  const [actAddress, setActAddress] = useState("");
  const [actCategory, setActCategory] = useState("ATTRACTION");
  const [actNotes, setActNotes] = useState("");
  const [actLat, setActLat] = useState("");
  const [actLng, setActLng] = useState("");

  // Fetch Trip Details
  const {
    data: tripDetails,
    isLoading: isLoadingDetails,
    isError,
  } = useQuery<Trip>({
    queryKey: ["trip", tripId],
    queryFn: () => travelApi.getTrip(tripId),
    enabled: !!tripId && !isNaN(tripId),
  });

  const places = tripDetails?.placesJson ?? (tripDetails as any)?.places_json;
  const shopping = tripDetails?.shoppingJson ?? (tripDetails as any)?.shopping_json;
  const placesList = useMemo(() => parseJsonCollection<PlaceToVisit>(places), [places]);
  const shoppingList = useMemo(() => parseJsonCollection<ShoppingItem>(shopping), [shopping]);

  const start = tripDetails?.startDate;
  const end = tripDetails?.endDate;
  const tripDays = useMemo(() => itineraryDays(start, end), [start, end]);
  const selectedDayStr = chosenDay && tripDays.includes(chosenDay) ? chosenDay : tripDays[0] ?? null;

  // Handlers - Trip CRUD
  const handleDeleteTrip = async (id: number) => {
    if (!confirm("Tem certeza que deseja excluir esta viagem?")) return;

    try {
      await travelApi.deleteTrip(id);
      toast.success("Viagem excluída.");
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      navigate("/travel");
    } catch {
      toast.error("Erro ao deletar viagem.");
    }
  };

  // Handlers - Activity CRUD
  const handleOpenActivityModal = (activity: ItineraryItem | null = null) => {
    if (activity) {
      setEditingActivity(activity);
      setActTitle(activity.title || "");
      setActDateTime(activity.dateTime ? activity.dateTime.slice(0, 16) : "");
      setActLocationName(activity.locationName || "");
      setActAddress(activity.address || "");
      setActCategory(activity.category || "ATTRACTION");
      setActNotes(activity.notes || "");
      setActLat(activity.latitude ? String(activity.latitude) : "");
      setActLng(activity.longitude ? String(activity.longitude) : "");
    } else {
      setEditingActivity(null);
      setActTitle("");
      const defaultTimeStr = selectedDayStr ? `${selectedDayStr}T10:00` : "";
      setActDateTime(defaultTimeStr);
      setActLocationName("");
      setActAddress("");
      setActCategory("ATTRACTION");
      setActNotes("");
      setActLat("");
      setActLng("");
    }
    setActivityError("");
    setIsActivityModalOpen(true);
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivityError("");
    const trimmedTitle = actTitle.trim();
    if (!trimmedTitle || !actDateTime || !tripId) {
      setActivityError("Informe o título, a data e a hora da atividade.");
      return;
    }

    setIsSavingActivity(true);
    try {
      const parsedLat = actLat ? parseFloat(actLat) : undefined;
      const parsedLng = actLng ? parseFloat(actLng) : undefined;

      const payload = {
        title: trimmedTitle,
        dateTime: actDateTime,
        locationName: actLocationName.trim() || undefined,
        address: actAddress.trim() || undefined,
        category: actCategory,
        notes: actNotes.trim() || undefined,
        latitude: parsedLat !== undefined && !isNaN(parsedLat) ? parsedLat : undefined,
        longitude: parsedLng !== undefined && !isNaN(parsedLng) ? parsedLng : undefined,
        completed: editingActivity ? editingActivity.completed : false,
      };

      if (editingActivity) {
        await travelApi.updateItineraryItem(tripId, editingActivity.id, payload);
        toast.success("Atividade atualizada!");
      } else {
        await travelApi.addItineraryItem(tripId, payload);
        toast.success("Atividade adicionada ao roteiro!");
      }

      queryClient.invalidateQueries({ queryKey: ["trip", tripId] });
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      setSelectedDayStr(actDateTime.split("T")[0]);
      setIsActivityModalOpen(false);
    } catch {
      setActivityError("Não foi possível salvar a atividade. Confira os dados e tente novamente.");
    } finally {
      setIsSavingActivity(false);
    }
  };

  const handleToggleActivity = async (activityId: number) => {
    try {
      await travelApi.toggleItineraryItem(tripId, activityId);
      queryClient.invalidateQueries({ queryKey: ["trip", tripId] });
    } catch {
      toast.error("Erro ao alterar status da atividade");
    }
  };

  const handleDeleteActivity = async (activityId: number) => {
    if (!confirm("Deseja remover esta atividade do roteiro?")) return;
    try {
      await travelApi.deleteItineraryItem(tripId, activityId);
      toast.success("Atividade removida.");
      queryClient.invalidateQueries({ queryKey: ["trip", tripId] });
    } catch {
      toast.error("Erro ao deletar atividade");
    }
  };

  // Schedule place to itinerary
  const handleSchedulePlaceToItinerary = (place: PlaceToVisit) => {
    setEditingActivity(null);
    setActTitle(place.name || "");
    setActLocationName(place.name || "");
    setActAddress(place.address || place.neighborhood || "");
    setActCategory(place.category || "ATTRACTION");
    setActNotes(place.notes || "");
    const defaultTimeStr = selectedDayStr ? `${selectedDayStr}T11:00` : "";
    setActDateTime(defaultTimeStr);
    setActLat("");
    setActLng("");
    setActivityError("");
    setIsActivityModalOpen(true);
  };

  // Handlers - Persistence for Collections
  // Serialize writes for one trip. Send only the edited field and never
  // replace the other tabs with a snapshot from an earlier request.
  type TripField = "notes" | "placesJson" | "shoppingJson";
  const { mutateAsync: saveField } = useMutation({
    scope: { id: "travel-" + tripId },
    mutationFn: ({ field, value }: { field: TripField; value: string }) => {
      if (field === "notes") return travelApi.updateNotes(tripId, value);
      if (field === "placesJson") return travelApi.updatePlaces(tripId, value);
      return travelApi.updateShopping(tripId, value);
    },
    onSuccess: (_, { field, value }) => {
      queryClient.setQueryData<Trip[]>(["trips"], trips =>
        Array.isArray(trips) ? trips.map(trip => trip.id === tripId ? { ...trip, [field]: value } : trip) : trips);
    },
  });

  const saveList = async (field: "placesJson" | "shoppingJson", value: string) => {
    const key = ["trip", tripId];
    queryClient.setQueryData<Trip>(key, old => old && { ...old, [field]: value });
    try {
      await saveField({ field, value });
    } catch {
      const current = queryClient.getQueryData<Trip>(key);
      if (current?.[field] === value) queryClient.invalidateQueries({ queryKey: key });
      toast.error(field === "placesJson" ? "Erro ao salvar lugares." : "Erro ao salvar a lista de compras.");
    }
  };
  const handleSavePlaces = (updated: PlaceToVisit[]) => saveList("placesJson", JSON.stringify(updated));
  const handleSaveShopping = (updated: ShoppingItem[]) => saveList("shoppingJson", JSON.stringify(updated));
  const handleSaveNotes = async (notes: string) => {
    await saveField({ field: "notes", value: notes });
    queryClient.setQueryData<Trip>(["trip", tripId], current => current && { ...current, notes });
  };

  // Loading state
  if (isLoadingDetails) {
    return (
      <div className="space-y-5">
        <div className="h-44 rounded-2xl bg-surface animate-pulse border border-white/[0.06]" />
        <div className="h-11 w-full max-w-md rounded-xl bg-surface animate-pulse border border-white/[0.06]" />
        <div className="h-96 rounded-2xl bg-surface animate-pulse border border-white/[0.06]" />
      </div>
    );
  }

  // Error / Not Found state
  if (isError || !tripDetails) {
    return (
      <div className="py-12">
        <EmptyState
          icon={<AlertCircle size={26} className="text-red-400" />}
          title="Viagem não encontrada"
          description={`A viagem de ID #${tripId} não existe ou foi removida.`}
          action={
            <button
              type="button"
              onClick={() => navigate("/travel")}
              className="inline-flex items-center gap-2 bg-zinc-100 text-zinc-950 hover:bg-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Voltar para Minhas Viagens</span>
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      {/* Top Header */}
      <TripHeader
        trip={tripDetails}
        onBack={() => navigate("/travel")}
        onEdit={() => setIsTripModalOpen(true)}
        onDelete={() => handleDeleteTrip(tripDetails.id)}
      />

      {/* Modular Navigation Tabs */}
      <TripTabsNav
        activeTab={activeTab}
        onChangeTab={(t) => setActiveTab(t)}
        counts={{
          itinerary: tripDetails.itinerary?.length || 0,
          places: placesList.length,
          shopping: shoppingList.length,
          shoppingPending: shoppingList.filter((i) => !i.purchased).length,
          hasNotes: !!tripDetails.notes,
        }}
      />

      {/* Tab Contents */}
      <SurfacePanel accent="sky" className="p-0" noPadding>
        <div className="p-4 sm:p-6">
          {activeTab === "itinerary" && (
            <TripItineraryTab
              trip={tripDetails}
              tripDays={tripDays}
              selectedDayStr={selectedDayStr}
              onSelectDay={(day) => setSelectedDayStr(day)}
              onOpenActivityModal={(act) => handleOpenActivityModal(act)}
              onToggleActivity={handleToggleActivity}
              onDeleteActivity={handleDeleteActivity}
            />
          )}

          {activeTab === "places" && (
            <TripPlacesTab
              places={placesList}
              onSavePlaces={handleSavePlaces}
              onSchedulePlace={handleSchedulePlaceToItinerary}
            />
          )}

          {activeTab === "shopping" && (
            <TripShoppingTab
              items={shoppingList}
              onSaveShopping={handleSaveShopping}
            />
          )}

          <TripNotesTab key={tripId} visible={activeTab === "notes"}
            notes={tripDetails.notes || ""} onSaveNotes={handleSaveNotes} />

          {activeTab === "transport" && (
            <TripTransportHotelTab
              trip={tripDetails}
              onEditTrip={() => setIsTripModalOpen(true)}
            />
          )}

          {activeTab === "map" && (
            <Suspense fallback={<p role="status" className="p-6 text-zinc-400">Carregando mapa…</p>}>
            <TripMapTab
              trip={tripDetails}
              items={tripDetails.itinerary || []}
              places={placesList}
            />
            </Suspense>
          )}
        </div>
      </SurfacePanel>

      {isTripModalOpen && <TripForm editingTrip={tripDetails} onClose={() => setIsTripModalOpen(false)} />}

      {isActivityModalOpen && (
        <Dialog variant="form" title={editingActivity ? "Editar atividade" : "Adicionar atividade no roteiro"}
          busy={isSavingActivity} onClose={() => setIsActivityModalOpen(false)}>
          <form onSubmit={handleSaveActivity} className="space-y-4">
            <div>
              <label htmlFor="actTitle" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Título da Atividade *
              </label>
              <input id="actTitle"
                type="text"
                required
                value={actTitle}
                onChange={(e) => setActTitle(e.target.value)}
                placeholder="Ex: Visita ao Museu, Almoço no Bistrô..."
                className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="actDateTime" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Data e Hora *
                </label>
                <input id="actDateTime"
                  type="datetime-local"
                  required
                  value={actDateTime}
                  onChange={(e) => setActDateTime(e.target.value)}
                  className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-white/25 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="actCategory" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Categoria
                </label>
                <select id="actCategory"
                  value={actCategory}
                  onChange={(e) => setActCategory(e.target.value)}
                  className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-white/25"
                >
                  <option value="ATTRACTION">Passeio / Atração</option>
                  <option value="FOOD">Gastronomia / Refeição</option>
                  <option value="TRANSPORT">Transporte / Deslocamento</option>
                  <option value="LODGING">Hospedagem / Check-in</option>
                  <option value="SHOPPING">Compras</option>
                  <option value="LEISURE">Lazer / Descanso</option>
                  <option value="OTHER">Outro</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="actLocationName" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Nome do Local
                </label>
                <input id="actLocationName"
                  type="text"
                  value={actLocationName}
                  onChange={(e) => setActLocationName(e.target.value)}
                  placeholder="Ex: Museu do Louvre"
                  className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
                />
              </div>
              <div>
                <label htmlFor="actAddress" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Endereço
                </label>
                <input id="actAddress"
                  type="text"
                  value={actAddress}
                  onChange={(e) => setActAddress(e.target.value)}
                  placeholder="Ex: Rue de Rivoli, 75001"
                  className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="actNotes" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Notas / Dicas de Acesso
              </label>
              <textarea id="actNotes"
                value={actNotes}
                onChange={(e) => setActNotes(e.target.value)}
                placeholder="Dicas de transporte, ingressos, horários ideais..."
                rows={2}
                className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors resize-none"
              />
            </div>

            {activityError && <p role="alert" className="os-form-error">{activityError}</p>}
            <div className="os-form-actions flex justify-end gap-2.5 pt-4 border-t border-white/[0.06]">
              <button
                type="button"
                disabled={isSavingActivity}
                onClick={() => setIsActivityModalOpen(false)}
                className="bg-white/[0.05] text-zinc-200 border border-white/[0.08] hover:bg-white/[0.1] font-medium px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSavingActivity}
                className="bg-zinc-100 text-zinc-950 hover:bg-white disabled:opacity-50 font-semibold px-5 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                {isSavingActivity ? "Salvando..." : "Salvar Atividade"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
