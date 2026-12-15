import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cloud, CloudRain, Sun, Wind, Droplets, CloudLightning } from "lucide-react";
import { gamingApi } from "@/lib/api";
import { Dialog } from "../ui/dialog";

interface Weather {
  name?: string;
  weather?: { main?: string; description?: string }[];
  main?: { temp?: number; humidity?: number };
  wind?: { speed?: number };
}

function weatherInfo(item: Weather) {
  const { main, description } = item.weather?.[0] ?? {};
  const Icon = main === "Thunderstorm" ? CloudLightning : main === "Clear" ? Sun :
    main === "Rain" || main === "Drizzle" ? CloudRain : Cloud;
  const degrees = item.main?.temp;
  return { Icon, city: item.name || "Local", description, temperature: degrees == null ? "—" : Math.round(degrees) + "°" };
}

export function WeatherWidget() {
  const [open, setOpen] = useState(false);
  const { data, isPending, isError, refetch } = useQuery<Weather[]>({
    queryKey: ["current-weather"],
    queryFn: gamingApi.getRoutineWeather,
    staleTime: 10 * 60_000, refetchInterval: 15 * 60_000,
  });
  if (isPending) return <div aria-hidden className="os-weather" />;
  if (isError && !data) return <button className="os-weather" onClick={() => refetch()}><Cloud size={16}/>Tentar carregar clima</button>;
  if (!Array.isArray(data) || !data.length) return null;
  return <>
    <button type="button" className="os-weather" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Detalhes do clima">
      {data.slice(0, 2).map((item, index) => {
        const { Icon, temperature, description, city } = weatherInfo(item);
        return <span key={index} title={city + " · " + (description || "Clima")}>
          <Icon size={17} /><span className="truncate">{city}</span><strong>{temperature}</strong>
        </span>;
      })}
      {data.length > 2 && <small>+{data.length - 2}</small>}
    </button>
    {open && <Dialog title="Clima agora" onClose={() => setOpen(false)}>
      {data.map((item, i) => {
        const { Icon, temperature, description, city } = weatherInfo(item);
        return <div key={i} className="py-4 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2 font-semibold"><Icon size={20} />{city}<span className="ml-auto">{temperature}</span></div>
          <p className="text-sm mt-1 text-zinc-400 first-letter:uppercase">{description}</p>
          <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-300 mt-3">
            <Droplets size={15} />Umidade {item.main?.humidity ?? "—"}% <Wind size={15} />Vento {item.wind?.speed ?? "—"} m/s
          </div>
        </div>;
      })}
    </Dialog>}
  </>;
}
