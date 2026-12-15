import { useState } from "react";
import { BookOpen } from "lucide-react";
import { sanitizeUrl } from "@/lib/security";

type SmartBookCoverProps = {
  url?: string | null;
  title: string;
  className?: string;
  large?: boolean;
};

export function SmartBookCover({ url, ...props }: SmartBookCoverProps) {
  const src = sanitizeUrl(url);
  return <Cover key={src} url={src} {...props} />;
}

function Cover({ url, title, className = "", large }: SmartBookCoverProps) {
  const [zoom, setZoom] = useState(large ? 3 : 2);
  if (!url || !zoom) {
    const palette = ((title?.charCodeAt(0) || 0) + (title?.length ?? 0)) % 4;
    return (
      <div className={"os-cover-art aspect-[2/3] " + className} data-cover={palette}
        role="img" aria-label={title ? "Sem capa para " + title : "Sem capa"}>
        <BookOpen size={24} aria-hidden />
        {large && <span>{title}</span>}
      </div>
    );
  }

  // A single native lazy image. Retry smaller covers only when an actual
  // visible Google Books image fails or returns a known placeholder.
  const google = /^https?:\/\/([\w-]+\.)*google\.com\//i.test(url);
  let src = url;
  if (google) {
    const candidate = new URL(url);
    candidate.searchParams.set("zoom", String(zoom));
    src = candidate.href;
  }
  const fallback = () => setZoom(google ? zoom - 1 : 0);

  return (
    <img
      key={src}
      src={src}
      alt={title || "Capa do livro"}
      loading="lazy"
      decoding="async"
      className={className}
      onError={fallback}
      onLoad={google ? ({ currentTarget: { naturalWidth: w, naturalHeight: h } }) => {
        if ((w === 575 && h === 750) || (w === 128 && h === 128) || (w <= 2 && h <= 2)) fallback();
      } : undefined}
    />
  );
}
