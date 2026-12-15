import { useSyncExternalStore } from "react";

const mobile = window.matchMedia("(width < 768px)");
function subscribe(notify: () => void) {
  mobile.addEventListener("change", notify);
  return () => mobile.removeEventListener("change", notify);
}

export function useIsMobile() {
  return useSyncExternalStore(subscribe, () => mobile.matches);
}
