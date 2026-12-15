import { useLocalDate } from "@/lib/hooks/use-clock";
import { lazy, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useAuthStore } from "@/lib/authStore";
import { preference, remember } from "@/lib/preferences";
import { accountName } from "@/lib/cookieUtils";
import { PageShell } from "@/components/ui/page-shell";
import { PanelEditor, type Panel } from "@/components/ui/panel-editor";
import { LoadBoundary } from "@/components/ui/load-boundary";
import { NearViewport } from "@/components/ui/near-viewport";
import { WeatherWidget } from "@/components/weather/weather-widget";
import { F1CountdownWidget } from "@/components/f1/f1-countdown-widget";
import { MediaWidget } from "@/components/media/media-widget";
import { ReadingWidget } from "@/components/reading/reading-widget";
import { GamingWidget } from "@/components/gaming/gaming-widget";

const panels = [
  { id: "race", name: "Próxima sessão de F1", Widget: F1CountdownWidget, wide: true },
  { id: "media", name: "Filmes em alta", Widget: MediaWidget },
  { id: "games", name: "Jogos", Widget: GamingWidget },
  { id: "reading", name: "Leituras", Widget: ReadingWidget, wide: true },
  { id: "sports", name: "Esportes", Widget: lazy(() => import("@/components/sports/sports-widget").then(m => ({ default: m.SportsWidget }))) },
  { id: "radar", name: "Lançamentos", Widget: lazy(() => import("@/components/media/release-radar-widget").then(m => ({ default: m.ReleaseRadarWidget }))), wide: true },
  { id: "battle", name: "Campeonato de F1", Widget: lazy(() => import("@/components/f1/f1-championship-battle").then(m => ({ default: m.F1ChampionshipBattle }))) },
  { id: "pulse", name: "Ritmo de leitura", Widget: lazy(() => import("@/components/reading/reading-pulse-widget").then(m => ({ default: m.ReadingPulseWidget }))) },
  { id: "balance", name: "Balanço de mídia", Widget: lazy(() => import("@/components/media/media-balance-widget").then(m => ({ default: m.MediaBalanceWidget }))) },
];
const defaults = panels.map(({ id, wide }) => ({ id, visible: true, wide: !!wide }));
const names = Object.fromEntries(panels.map(p => [p.id, p.name]));

function restore(key: string): Panel[] {
  try {
    const rows = JSON.parse(preference(key) ?? "null");
    if (Array.isArray(rows) && rows.length === defaults.length &&
        defaults.every(d => rows.some(r => d.id === r?.id && typeof r.visible === "boolean" &&
          typeof r.wide === "boolean")) && rows.some(r => r.visible)) return rows;
  } catch { /* Preferências antigas ou inválidas. */ }
  return defaults;
}

// Derive spans from order only. CSS selects a layout without measuring individual cards.
function spans(rows: Panel[], columns: number) {
  let used = 0;
  const result: number[] = [];
  rows.forEach((row, i) => {
    let span = row.wide ? 2 : 1;
    if (span + used > columns) {
      if (result[i - 1] === 1) {
        result[i - 1]++;
        used = 0;
      } else {
        span = 1;
      }
    }
    result.push(span);
    used = (used + span) % columns;
  });
  return result;
}

export default function Home() {
  const user = useAuthStore(state => state.userId);
  const key = "lifeos:dashboard:v1:" + (user ?? "local");
  const [rows, setRows] = useState(() => restore(key));
  const [editing, setEditing] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const visible = rows.filter(row => row.visible);
  const tablet = spans(visible, 2);
  const desktop = spans(visible, 3);
  const name = accountName().split(" ")[0];
  const date = useLocalDate("hour");
  const hour = date.getHours();
  const greeting = hour < 5 || hour >= 18 ? "Boa noite" : hour < 12 ? "Bom dia" : "Boa tarde";
  return (
    <PageShell maxWidth="full">
      <header className="os-today">
        <div className="os-welcome">
          <p>{date.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1>{greeting}{name ? ", " + name : ""}<span>.</span></h1>
        </div>
        <WeatherWidget />
        <button className="os-customize" aria-label="Personalizar painel" aria-haspopup="dialog" onClick={() => setEditing(true)}>
          <SlidersHorizontal size={17} /><span>Personalizar</span>
        </button>
      </header>
      {temporary && <p role="status">Alterações válidas apenas nesta sessão.</p>}
      <div className="os-grid">
        {visible.map((row, index) => {
          const { Widget } = panels.find(m => m.id === row.id)!;
          return (
            <NearViewport key={row.id} eager={index < 2} height={318}
              className={"os-cell os-cell-" + row.id + " os-tablet-" + tablet[index] + " os-desktop-" + desktop[index]}>
              <LoadBoundary name={"o cartão “" + names[row.id] + "”"}>
                <Widget />
              </LoadBoundary>
            </NearViewport>
          );
        })}
      </div>
      {editing && <PanelEditor initial={rows} names={names} defaults={defaults} close={() => setEditing(false)}
        save={next => {
          setRows(next);
          setTemporary(!remember(key, JSON.stringify(next)));
          setEditing(false);
        }} />}
    </PageShell>
  );
}
