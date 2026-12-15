"use client";

import { useState } from "react";
import { Film, Tv } from "lucide-react";
import { sanitizeUrl } from "@/lib/security";

interface MediaPosterProps {
  src?: string | null;
  alt: string;
  type?: "MOVIE" | "SERIES";
  className?: string;
  iconClassName?: string;
}

/**
 * Lazy-loaded, sanitized poster image with graceful fallback on error or missing URL.
 */
export function MediaPoster({
  src,
  alt,
  type = "MOVIE",
  className = "w-full h-full object-cover",
  iconClassName = "w-7 h-7 text-zinc-700",
}: MediaPosterProps) {
  const [hasError, setHasError] = useState(false);
  const safeSrc = sanitizeUrl(src);

  if (!safeSrc || hasError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-raised">
        {type === "MOVIE" ? (
          <Film className={iconClassName} />
        ) : (
          <Tv className={iconClassName} />
        )}
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt || "Poster"}
      loading="lazy"
      decoding="async"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
