import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Clapperboard, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/ui/page-shell";
import { MediaPoster } from "@/components/media/media-poster";
import { buildLmsMediaUrl, buildTmdbImageUrl } from "@/lib/media-urls";
import { moviesApi } from "@/lib/media-api";

export function MediaWidget() {
  const { data: movies = [], isPending, isError, refetch } = useQuery({
    queryKey: ["media-popular-widget"],
    queryFn: async () => {
      const res = await moviesApi.getPopularMovies(1);
      return Array.isArray(res?.results) ? res.results.slice(0, 4) : [];
    },
    staleTime: 15 * 60_000,
  });
  const [hero, ...others] = movies;
  const image = buildTmdbImageUrl(hero?.backdrop_path || hero?.poster_path, "w500");

  return <section className="os-panel os-movies">
    <div className="os-card-head">
      <h2><Clapperboard className="text-purple-400" size={18} />Em alta no cinema</h2>
      <Link to="/media" aria-label="Abrir filmes e séries"><ArrowUpRight size={18} /></Link>
    </div>
    {isPending ? <div className="os-loading" aria-label="Carregando filmes" /> :
      hero ? <div className="os-movie-grid">
        <a href={buildLmsMediaUrl("MOVIE", hero.id)} target="_blank" rel="noopener noreferrer" className="os-movie">
          {image ? <MediaPoster src={image} alt="" className="os-backdrop" /> :
            <div className="os-film-reel" aria-hidden><Clapperboard size={48} /></div>}
          <div>
            <h3>{hero.title}</h3>
            <p>{hero.overview}</p>
          </div>
          {typeof hero.vote_average === "number" && <span className="os-rating"><Star fill="currentColor" size={13} />{hero.vote_average.toFixed(1)}</span>}
        </a>
        {others.length > 0 && <div className="os-other-movies">
          {others.map(movie => (
            <a key={movie.id} href={buildLmsMediaUrl("MOVIE", movie.id)} title={movie.title} target="_blank" rel="noopener noreferrer">
              <span className="os-thumbnail"><MediaPoster src={buildTmdbImageUrl(movie.poster_path, "w200")} alt={movie.title} iconClassName="w-4 h-4 text-zinc-400" /></span>
              <span className="min-w-0"><span className="line-clamp-2">{movie.title}</span>
                {typeof movie.vote_average === "number" && <span className="os-rating"><Star fill="currentColor" size={11} />{movie.vote_average.toFixed(1)}</span>}
              </span>
            </a>
          ))}
        </div>}
      </div> :
        <EmptyState title={isError ? "Cinema indisponível" : "Sem destaques agora"}
          action={isError && <button className="os-customize" onClick={() => refetch()}>Tentar novamente</button>} />}
  </section>;
}
