import { sanitizeUrl } from "@/lib/security";

export const LMS_BASE_URL = "https://filmes.lucasmks.com.br";

/**
 * Builds and sanitizes an external LMS Filmes URL for a movie or series.
 */
export function buildLmsMediaUrl(
  type: "MOVIE" | "SERIES",
  id?: string | number | null,
): string | null {
  if (id === null || id === undefined || id === "") return sanitizeUrl(LMS_BASE_URL);
  const segment = type === "MOVIE" ? "filmes" : "series";
  const safeId = encodeURIComponent(String(id).trim());
  return sanitizeUrl(`${LMS_BASE_URL}/${segment}/${safeId}`);
}

/**
 * Builds and sanitizes a TMDB image URL from a path or full URL.
 */
export function buildTmdbImageUrl(
  pathOrUrl?: string | null,
  size: "w200" | "w500" | "w780" = "w500",
): string | null {
  if (!pathOrUrl || typeof pathOrUrl !== "string") return null;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return sanitizeUrl(trimmed);
  }

  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return sanitizeUrl(`https://image.tmdb.org/t/p/${size}${normalizedPath}`);
}
