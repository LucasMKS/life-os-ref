import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CloudSun, Droplets, Loader2, Wind } from "lucide-react";

type Observation = {
  temperature_2m: number;
  wind_speed_10m?: number;
  relative_humidity_2m?: number;
  weather_code?: number;
};

const format = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

function condition(code?: number) {
  if (code === 0) return "Céu limpo";
  if (code === 1 || code === 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code === 45 || code === 48) return "Nevoeiro";
  if (code && code >= 51 && code <= 57) return "Garoa";
  if (code && code >= 61 && code <= 67) return "Chuva";
  if (code && ((code >= 71 && code <= 77) || code === 85 || code === 86)) return "Neve";
  if (code && code >= 80 && code <= 82) return "Pancadas de chuva";
  if (code && code >= 95) return "Tempestade";
  return "Condições atuais";
}

async function getWeather(destination: string, signal: AbortSignal): Promise<Observation> {
  const options = { signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]), credentials: "omit" as const };
  const search = new URLSearchParams({ format: "json", q: destination, limit: "1" });
  const geo = await fetch("https://nominatim.openstreetmap.org/search?" + search, options);
  if (!geo.ok) throw new Error("Não foi possível localizar o destino.");
  const [place] = await geo.json();
  const latitude = Number.parseFloat(place?.lat);
  const longitude = Number.parseFloat(place?.lon);
  if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) throw new Error("Destino não localizado.");
  const params = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude),
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
  });
  const result = await fetch("https://api.open-meteo.com/v1/forecast?" + params, options);
  if (!result.ok) throw new Error("Clima indisponível.");
  const { current } = await result.json();
  if (!Number.isFinite(current?.temperature_2m)) throw new Error("Faltam dados de clima.");
  return current;
}

export function TripWeather({ destination }: { destination: string }) {
  const [requested, setRequested] = useState(false);
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["trip-weather", destination],
    queryFn: ({ signal }) => getWeather(destination, signal),
    enabled: requested,
    staleTime: 10 * 60_000, retry: false,
  });
  if (!destination) return null;
  if (!requested || !data) {
    return <div className="os-trip-climate">
      <button type="button" className="os-customize" disabled={isFetching}
        onClick={() => requested ? refetch() : setRequested(true)}>
        {isFetching ? <Loader2 size={17} className="animate-spin" /> : <CloudSun size={18} />}
        {isFetching ? "Consultando…" : isError ? "Tentar de novo" : "Ver clima atual"}
      </button>
      <small role="status">{isError ? "Clima indisponível." : "Destino via OpenStreetMap e Open-Meteo"}</small>
    </div>;
  }
  return <div className="os-trip-climate" role="status">
    <div className="os-observation">
      <div><strong>{format.format(data.temperature_2m)} °C</strong><small>{condition(data.weather_code)}</small></div>
      <div>
        <span><Wind size={14} aria-hidden /> Vento {Number.isFinite(data.wind_speed_10m) ? format.format(data.wind_speed_10m!) + " km/h" : "—"}</span>
        <span><Droplets size={14} aria-hidden /> Umidade {Number.isFinite(data.relative_humidity_2m) ? data.relative_humidity_2m + "%" : "—"}</span>
      </div>
    </div>
    <small>© <a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer" target="_blank">OpenStreetMap</a> · <a href="https://open-meteo.com/" rel="noopener noreferrer" target="_blank">Open-Meteo</a></small>
  </div>;
}
