import { CalendarDays } from "lucide-react";
import { sessionDate, useF1Sessions } from "@/lib/hooks/use-f1-weather";
import { F1CountdownWidget } from "./f1-countdown-widget";

const format = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

export function F1Widget() {
  const { data: sessions } = useF1Sessions();
  const otherSessions = sessions?.slice(1) ?? [];
  return (
    <div className="os-schedule">
      <F1CountdownWidget schedule />
      {otherSessions.length > 0 && (
        <section className="os-schedule-list">
          <h3><CalendarDays size={16} />A seguir</h3>
          <ol>
            {otherSessions.map(session => {
              const date = sessionDate(session.date);
              const meeting = session.meetingName || session.name?.split(" - ")[0];
              return (
                <li key={session.id}>
                  <div>
                    <strong>{session.name?.split(" - ").pop() || "Sessão"}</strong>
                    {meeting && meeting !== sessions?.[0]?.meetingName && meeting !== session.name && <p>{meeting}</p>}
                  </div>
                  {Number.isFinite(date.getTime())
                    ? <time dateTime={date.toISOString()}>{format.format(date)}</time>
                    : <span>A confirmar</span>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
