import { startTransition, Suspense, useEffect, useRef, useState, type ReactNode } from "react";

// Mount once, shortly before a section is needed. Never discard an open control on scroll.
export function NearViewport({ children, eager = false, height = 280, className = "" }: {
  children: ReactNode; eager?: boolean; height?: number; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(eager || !("IntersectionObserver" in window));
  useEffect(() => {
    if (ready || eager || !ref.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        startTransition(() => setReady(true));
      }
    }, { rootMargin: "160px 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ready, eager]);
  // Keep this boundary mounted while scrolling. React can keep the original
  // space reserved until the chunk arrives instead of swapping two skeletons.
  const placeholder = <div aria-hidden className="os-placeholder" style={{ minHeight: height }} />;
  return (
    <div ref={ref} className={className}>
      <Suspense fallback={placeholder}>
        {ready || eager ? children : placeholder}
      </Suspense>
    </div>
  );
}
