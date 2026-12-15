import { useLayoutEffect, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import Cookies from "js-cookie";
import { useAuthStore } from "@/lib/authStore";
import { extractUserIdFromToken } from "@/lib/jwtUtils";
import { isTokenExpired } from "@/lib/security";

// The cookie belongs to the shared login. Reconcile it before showing private
// pages and on return from another tab, without polling or persisting a copy.
function syncSession() {
  if (document.hidden) return;
  const current = useAuthStore.getState();
  const token = Cookies.get("auth_token");
  if (!token || isTokenExpired(token)) {
    if (current.token || token) current.logout();
    return;
  }
  if (current.token === token && current.userId) return;
  const id = extractUserIdFromToken(token);
  if (id) current.setAuth(token, id);
  else current.logout();
}

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { token, userId } = useAuthStore();
  const isPublic = pathname === "/login" || pathname === "/auth/callback";
  const cookie = Cookies.get("auth_token");
  const valid = !!cookie && !isTokenExpired(cookie);

  useLayoutEffect(() => {
    syncSession();
    window.addEventListener("focus", syncSession);
    window.addEventListener("pageshow", syncSession);
    document.addEventListener("visibilitychange", syncSession);
    return () => {
      window.removeEventListener("focus", syncSession);
      window.removeEventListener("pageshow", syncSession);
      document.removeEventListener("visibilitychange", syncSession);
    };
  }, [pathname, token]);

  if (isPublic) return children;
  if (!valid) return <Navigate to="/login" replace />;
  if (token !== cookie || !userId) return <p role="status" className="p-6">Atualizando sessão…</p>;
  return children;
}
