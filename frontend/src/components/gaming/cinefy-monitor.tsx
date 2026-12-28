import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Pause, Play, Radio } from "lucide-react";
import { useAuthStore } from "@/lib/authStore";
import { SurfacePanel } from "../ui/page-shell";

type Monitor = {
  enabled: boolean;
  checked: number | null;
  heartbeat: number | null;
  state: string;
  pending: boolean;
  lastUpload: string | null;
};
const messages: Record<string, string> = {
  starting: "Aguardando a primeira consulta",
  checking: "Consultando o canal",
  recording: "Gravando amostra de 30 segundos",
  offline: "Yayah está offline",
  restricted: "A transmissão exige acesso de assinante",
  unsupported: "O player não permitiu capturar áudio e vídeo",
  unknown: "Não foi possível identificar o estado do canal",
  error: "Falha na consulta. Nova tentativa em cinco minutos",
  saved: "Amostra concluída",
  paused: "Monitor pausado",
};
const key = ["cinefy-monitor"];
async function request(action?: "arm" | "pause"): Promise<Monitor | null> {
  const token = useAuthStore.getState().token;
  if (!token) return null;
  const response = await fetch("/cinefy-dvr", {
    method: action ? "POST" : "GET",
    headers: { Authorization: "Bearer " + token, ...(action ? {"X-Cinefy-Action": action} : {}) },
    credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
  });
  if (response.status === 403 || response.status === 404) return null;
  if (!response.ok) throw Error("Indisponível");
  if (!response.headers.get("content-type")?.includes("application/json")) return null;
  const data = await response.json();
  return typeof data?.enabled === "boolean" ? data : null;
}

export function CinefyMonitor() {
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: key, queryFn: () => request(), retry: false, staleTime: 5000,
    refetchInterval: q => q.state.data?.pending || q.state.data?.enabled ? 15000 : false,
  });
  const change = useMutation({
    mutationFn: (enabled: boolean) => request(enabled ? "arm" : "pause"),
    onSuccess: async data => {
      await cache.cancelQueries({queryKey:key});
      cache.setQueryData(key, data);
    },
    onError: () => { void query.refetch(); },
  });
  const data = query.data;
  if (!data && !query.isError) return null;
  const stale = data?.heartbeat && query.dataUpdatedAt - data.heartbeat > 120000;
  return <SurfacePanel title="Cinefy · Yayah" icon={<Radio size={17} className="text-violet-400" />}
    action={<a href="https://cinefy.gg/yayah/live" target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-2 text-sm">Abrir canal <ExternalLink size={14}/></a>}>
    {data && <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1 basis-60">
        <p role="status" className="font-semibold text-sm">
          {data.enabled ? "Ativo" : "Pausado"} · {stale ? "Sem resposta do gravador" : messages[data.state] ?? "Aguardando"}
        </p>
        <p className="mt-1 text-xs text-zinc-400">{data.checked ?
          "Última verificação em " + new Date(data.checked).toLocaleString("pt-BR") : "Sem verificação anterior"}</p>
      </div>
      <button type="button" className="os-primary min-h-11" disabled={change.isPending || (!data.enabled && data.pending)}
        onClick={() => change.mutate(!data.enabled)}>
        {data.enabled ? <Pause size={15}/> : <Play size={15}/>}
        {change.isPending ? "Salvando…" : data.enabled ? "Pausar monitor" : "Ativar para uma amostra"}
      </button>
      <div className="basis-full text-sm leading-relaxed text-zinc-400">
        <p>Verifica o canal público a cada 2 minutos. Grava 30 segundos e pausa automaticamente. Pausar durante a gravação descarta a amostra incompleta.</p>
        <p className="mt-1">{data.pending ? "Envio ao Drive pendente" : "Google Drive"} · CinefyLives/yayah</p>
        {data.lastUpload && <p className="break-all text-xs">Último envio · {data.lastUpload}</p>}
      </div>
    </div>}
    {(query.isError || change.isError) && <p role="alert" className="text-sm">Não foi possível confirmar o estado. <button type="button" className="underline" onClick={()=>{change.reset();void query.refetch();}}>Verificar novamente</button></p>}
  </SurfacePanel>;
}
