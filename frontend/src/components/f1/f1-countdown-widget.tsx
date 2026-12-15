import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BellRing, Flag, Thermometer } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { f1Api } from "@/lib/api";
import { sessionDate, useF1Sessions, useSessionTiming } from "@/lib/hooks/use-f1-weather";

const SessionReminder = lazy(() => import("./session-reminder"));

function Countdown({ target }: { target: number }) {
  const timer = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((target - Date.now()) / 1000)));
  useEffect(() => {
    const element = timer.current;
    if (!element) return;
    let visible = true;
    let timeout: number;
    function refresh() {
      clearTimeout(timeout);
      if (document.hidden || !visible) return;
      const remaining = Math.max(0, target - Date.now());
      setSeconds(Math.ceil(remaining / 1000));
      if (remaining) timeout = window.setTimeout(refresh, remaining % 1000 || 1000);
    }
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    }) : undefined;
    observer?.observe(element);
    if (!observer) refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      observer?.disconnect();
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [target]);

  const units = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60, seconds % 60];
  return <div ref={timer} className="os-countdown" role="timer" aria-label="Tempo até a sessão">
    {seconds ? ["Dias", "Horas", "Min", "Seg"].map((label, i) => (
      <div key={label}><strong>{String(units[i]).padStart(2, "0")}</strong><span>{label}</span></div>
    )) : <span>Horário de início atingido</span>}
  </div>;
}

function TrackConditions({ poll }: { poll: boolean }) {
  const { data } = useQuery({
    queryKey: ["f1-weather-latest"], queryFn: f1Api.getLiveWeather, refetchInterval: poll ? 60_000 : false, staleTime: 30_000,
  });
  if (data?.trackTemperature == null) return null;
  return <span className="os-track-weather"><Thermometer size={15} />Pista {data.trackTemperature}°{data.rainfall != null && (data.rainfall > 0 ? " · Chuva" : " · Seco")}</span>;
}

export function F1CountdownWidget({ schedule = false }: { schedule?: boolean }) {
  const [reminder, setReminder] = useState<{ start: number; event: string; session: string } | null>(null);
  const { data: sessions, isPending, isError, refetch } = useF1Sessions(true);
  const session = sessions?.[0];
  const live = /^(ao vivo|live)$/i.test(session?.status ?? "");
  const start = sessionDate(session?.date ?? "");
  const valid = Number.isFinite(start.getTime());
  const { canRemind, showWeather } = useSessionTiming(start.getTime(), live);
  const parts = session?.name?.split(" - ") ?? [];
  const title = parts.pop() || "Próxima sessão";
  const event = session?.meetingName || parts[0] || "Fórmula 1";

  return (
    <>
    <section className="os-race">
      <div className="os-speedway" aria-hidden>
        <svg viewBox="0 0 360 360" fill="none" preserveAspectRatio="xMaxYMid slice">
          <defs>
            <linearGradient id="race-lane" x1="15%" x2="80%" y1="95%" y2="0%">
              <stop stopColor="#f8246a" stopOpacity="0"/><stop offset=".48" stopColor="#fa355a"/><stop offset="1" stopColor="#ff845b"/>
            </linearGradient>
            <path id="race-line" d="M-25 362 200 202Q224 185 209 158L194 132Q166 86 213 53L380-62"/>
          </defs>
          <g stroke="url(#race-lane)">
            <use href="#race-line" strokeWidth="58" opacity=".25" x="100" />
            <use href="#race-line" strokeWidth="28" x="51" />
            <use href="#race-line" strokeWidth="6" x="24" />
            <use href="#race-line" strokeWidth="2" x="11" />
            <use href="#race-line" strokeWidth="1" opacity=".6" />
            <use href="#race-line" strokeWidth="1" x="-12" opacity=".4" />
            <use href="#race-line" strokeWidth="2" strokeDasharray="11 7" x="99" />
          </g>
        </svg>
      </div>
      <div className="os-race-meta">
        <div className="os-race-tag"><Flag size={15} />Fórmula 1 <span />{live ? "Ao vivo" : "Próxima sessão"}</div>
        {showWeather && <TrackConditions poll={!schedule} />}
      </div>
      {isPending ? <p role="status">Buscando a programação…</p> : session ? (
        <div className="os-race-details">
          <h2>{event}</h2>
          <p>{title}{valid && <time dateTime={start.toISOString()}> · {start.toLocaleString("pt-BR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>}</p>
          {live ? <strong className="os-live">Sessão em andamento</strong> :
            valid && <Countdown key={start.getTime()} target={start.getTime()} />}
        </div>
      ) : <div className="os-race-details">
        <h2>{isError ? "Calendário indisponível" : "Entre etapas"}</h2>
        {isError ? <button className="underline py-2" onClick={() => refetch()}>Tentar novamente</button> :
          <p>A próxima sessão ainda não foi anunciada.</p>}
      </div>}
      {(!schedule || canRemind) && (
        <div className="os-race-footer">
          {!schedule && <Link to="/f1" aria-label="Ver programação"><span>Programação</span><ArrowUpRight size={16} /></Link>}
          {canRemind && <button type="button" aria-haspopup="dialog" onClick={() =>
            setReminder({ start: start.getTime(), event, session: title })}>
            <BellRing size={16} />Avisar 10 min antes
          </button>}
        </div>
      )}
    </section>
    {reminder && <Suspense fallback={<span role="status" className="sr-only">Abrindo lembrete…</span>}>
      <SessionReminder {...reminder} close={() => setReminder(null)} />
    </Suspense>}
    </>
  );
}
