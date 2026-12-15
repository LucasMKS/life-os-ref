import { useQuery } from "@tanstack/react-query";
import { Gamepad2, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { gamingApi } from "@/lib/api";
import { sanitizeUrl } from "@/lib/security";

interface GamingNews {
  id: string;
  title: string;
  game?: string;
  publishedAt?: string;
  url?: string;
}
const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });

function formatDate(raw?: string) {
  if (!raw) return "";
  const date = new Date(/(?:Z|[+-]\d\d:?\d\d)$/i.test(raw) ? raw : raw + "Z");
  return Number.isNaN(date.getTime()) ? "" : dateFormat.format(date);
}

export function GamingWidget() {
  const { data: news, isPending, isError, refetch } = useQuery<GamingNews[]>({
    queryKey: ["gaming-news"], queryFn: gamingApi.getNews,
  });
  const latest = Array.isArray(news) ? news.slice(0, 4) : [];
  return <section className="os-panel os-updates">
    <div className="os-card-head">
      <h2><Gamepad2 className="text-blue-400" size={19} />Novidades dos jogos</h2>
      <Link to="/gaming" aria-label="Abrir jogos"><ArrowUpRight size={18}/></Link>
    </div>
    {isPending ? <div className="os-loading" aria-label="Buscando jogos" /> : latest.length ?
      <ul>{latest.map(item => {
        const url = sanitizeUrl(item.url);
        const row = <><div><span>{item.game || "Jogo"}</span><time>{formatDate(item.publishedAt)}</time></div>
          <p title={item.title}>{item.title || "Atualização"}</p></>;
        return <li key={item.id}>{url ? <a href={url} target="_blank" rel="noopener noreferrer">{row}</a> : row}</li>;
      })}</ul> :
      <div className="text-center my-auto py-5 text-sm text-zinc-400">
        {isError ? <button className="os-customize" onClick={() => refetch()}>Recarregar notícias</button> :
        <Link to="/gaming">Escolher jogos para acompanhar</Link>}
      </div>}
  </section>;
}
