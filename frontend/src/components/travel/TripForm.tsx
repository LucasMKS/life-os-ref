import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Dialog } from "@/components/ui/dialog";
import { travelApi } from "@/lib/api";
import type { Trip } from "@/lib/types";

export function TripForm({ editingTrip, onClose }: { editingTrip: Trip | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [tripError, setTripError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [tripDestination, setTripDestination] = useState(editingTrip?.destination ?? "");
  const [tripStartDate, setTripStartDate] = useState(editingTrip?.startDate?.split("T")[0] ?? "");
  const [tripEndDate, setTripEndDate] = useState(editingTrip?.endDate?.split("T")[0] ?? "");
  const [tripFlightInfo, setTripFlightInfo] = useState(editingTrip?.flightInfo ?? "");
  const [tripHotelInfo, setTripHotelInfo] = useState(editingTrip?.hotelInfo ?? "");
  const [tripNotes, setTripNotes] = useState(editingTrip?.notes ?? "");

  const handleSaveTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setTripError("");
    const trimmedDest = tripDestination.trim();
    const start = tripStartDate.split("T")[0];
    const end = tripEndDate.split("T")[0];

    if (!trimmedDest || !start || !end) {
      setTripError("Preencha o destino e as datas.");
      return;
    }

    if (end < start) {
      setTripError("A data de volta não pode ser anterior à data de ida.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        destination: trimmedDest,
        startDate: start,
        endDate: end,
        flightInfo: tripFlightInfo.trim(),
        hotelInfo: tripHotelInfo.trim(),
        notes: tripNotes.trim(),
        checklistJson: editingTrip?.checklistJson ?? (editingTrip as any)?.checklist_json,
        placesJson: editingTrip?.placesJson ?? (editingTrip as any)?.places_json,
        shoppingJson: editingTrip?.shoppingJson ?? (editingTrip as any)?.shopping_json,
        tasksJson: editingTrip?.tasksJson ?? (editingTrip as any)?.tasks_json,
      };

      if (editingTrip) {
        await travelApi.updateTrip(editingTrip.id, payload);
        queryClient.invalidateQueries({ queryKey: ["trip", editingTrip.id] });
        toast.success("Viagem atualizada com sucesso!");
        queryClient.invalidateQueries({ queryKey: ["trips"] });
        onClose();
      } else {
        const createdTrip = await travelApi.createTrip(payload);
        toast.success("Nova viagem criada!");
        queryClient.invalidateQueries({ queryKey: ["trips"] });
        onClose();
        if (createdTrip && createdTrip.id) {
          navigate(`/travel/${createdTrip.id}`);
        }
      }
    } catch {
      setTripError("Não foi possível salvar a viagem. Confira os dados e tente novamente.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog variant="form" title={editingTrip ? "Editar viagem" : "Nova viagem"}
      busy={isSaving} onClose={onClose}>
      <form onSubmit={handleSaveTrip} className="space-y-4">
        <div>
          <label htmlFor="tripDestination" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
            Destino da Viagem *
          </label>
          <input id="tripDestination" data-initial-focus
            type="text"
            required
            value={tripDestination}
            onChange={(e) => setTripDestination(e.target.value)}
            placeholder="Ex: Tóquio, Paris, Santiago, Nova York..."
            className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="tripStartDate" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
              Data de Ida *
            </label>
            <input id="tripStartDate"
              type="date"
              required
              value={tripStartDate}
              onChange={(e) => setTripStartDate(e.target.value)}
              className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/25 transition-colors"
            />
          </div>
          <div>
            <label htmlFor="tripEndDate" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
              Data de Volta *
            </label>
            <input id="tripEndDate"
              type="date"
              required
              value={tripEndDate}
              onChange={(e) => setTripEndDate(e.target.value)}
              className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/25 transition-colors"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tripFlightInfo" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
            Voo & Transporte (Opcional)
          </label>
          <textarea id="tripFlightInfo"
            value={tripFlightInfo}
            onChange={(e) => setTripFlightInfo(e.target.value)}
            placeholder="Ex: Voo LA-8084 GRU -> JFK, Localizador: AB12CD"
            rows={2}
            className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors resize-none"
          />
        </div>

        <div>
          <label htmlFor="tripHotelInfo" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
            Hotel & Hospedagem (Opcional)
          </label>
          <textarea id="tripHotelInfo"
            value={tripHotelInfo}
            onChange={(e) => setTripHotelInfo(e.target.value)}
            placeholder="Ex: Grand Hotel Shinjuku, Check-in: 15h"
            rows={2}
            className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors resize-none"
          />
        </div>

        <div>
          <label htmlFor="tripNotes" className="block text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
            Notas Gerais
          </label>
          <textarea id="tripNotes"
            value={tripNotes}
            onChange={(e) => setTripNotes(e.target.value)}
            placeholder="Dicas de câmbio, regras da alfândega, etc."
            rows={2}
            className="w-full bg-canvas border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors resize-none"
          />
        </div>

        {tripError && <p className="os-form-error" role="alert">{tripError}</p>}
        <div className="os-form-actions flex justify-end gap-2.5 pt-4 border-t border-white/[0.06]">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="bg-white/[0.05] text-zinc-200 border border-white/[0.08] hover:bg-white/[0.1] font-medium px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="bg-zinc-100 text-zinc-950 hover:bg-white disabled:opacity-50 font-semibold px-5 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
          >
            {isSaving ? "Salvando..." : "Salvar viagem"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
