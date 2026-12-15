import { useCallback, useState } from "react";
import { useNextDeadline } from "@/lib/hooks/use-clock";
import { reminderTime } from "@/lib/hooks/use-f1-weather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { BellRing, Check } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { customNotificationApi } from "@/lib/api";
import type { CustomNotification, CustomNotificationRequest } from "@/lib/types";

// The scheduler interprets ONCE reminders in São Paulo, even when the
// dashboard is open in a browser using another time zone.
const zone = "America/Sao_Paulo";
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
});
const clock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const label = new Intl.DateTimeFormat("pt-BR", {
  timeZone: zone, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
});
const reminderKey = ["custom-notifications"];

export default function SessionReminder({ start, event, session, close }: {
  start: number; event: string; session: string; close: () => void;
}) {
  const client = useQueryClient();
  const when = reminderTime(start);
  const [tooLate, setExpired] = useState(false);
  const deadline = useNextDeadline(useCallback(() => Date.now() < when ? when : Infinity, [when]));
  const expired = tooLate || !Number.isFinite(deadline);

  const schedule: CustomNotificationRequest = {
    title: ("F1 · " + event + " · " + session).slice(0, 140),
    description: "A sessão começa em 10 minutos.",
    time: clock.format(when), specificDate: calendar.format(when),
    recurrence: "ONCE", enabled: true, sendTelegram: false,
  };
  const reminders = useQuery({
    queryKey: reminderKey,
    queryFn: customNotificationApi.getAll,
    enabled: !expired,
    staleTime: 0,
  });
  const existing = Array.isArray(reminders.data) && reminders.data.find(item =>
    item.recurrence === "ONCE" && item.title === schedule.title &&
    item.specificDate === schedule.specificDate && item.time === schedule.time);
  const create = useMutation({
    mutationFn: () => customNotificationApi.create(schedule),
    onSuccess: saved => {
      client.setQueryData<CustomNotification[]>(reminderKey, previous => [saved, ...(previous ?? [])]);
    },
    onError: () => client.invalidateQueries({ queryKey: reminderKey }),
  });
  const saved = create.isSuccess || Boolean(existing && existing.enabled);

  return (
    <Dialog title="Lembrete da sessão" onClose={close}>
      <div className="os-reminder">
        <div>
          <strong>{event}</strong>
          <p>{session} · {label.format(start)} (Brasília)</p>
        </div>
        {saved ? (
          <p role="status"><Check size={18} />Lembrete ativo para {label.format(when)} (Brasília).</p>
        ) : expired ? (
          <p role="status">O horário do aviso já passou.</p>
        ) : reminders.isError ? (
          <button className="os-primary" onClick={() => reminders.refetch()}>Tentar consultar lembretes de novo</button>
        ) : reminders.isFetching ? (
          <p role="status">Verificando lembretes…</p>
        ) : existing ? (
          <p>Você já tem um lembrete pausado para esta sessão. É possível reativá-lo em Lembretes.</p>
        ) : (
          <>
            <p>O Life OS vai avisar em {label.format(when)} (Brasília), 10 minutos antes da sessão. O aviso é único e aparece nas notificações do Life OS.</p>
            {create.isError && <p role="alert">Não foi possível salvar. Tente novamente.</p>}
            <button className="os-primary" disabled={create.isPending}
              onClick={() => Date.now() >= when ? setExpired(true) : create.mutate()}>
              <BellRing size={17} />{create.isPending ? "Salvando…" : "Confirmar lembrete"}
            </button>
          </>
        )}
        <Link to="/notifications?tab=custom">Gerenciar lembretes</Link>
      </div>
    </Dialog>
  );
}
