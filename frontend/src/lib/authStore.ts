import { create } from "zustand";
import Cookies from "js-cookie";
import { cookieUtils } from "./cookieUtils";
import { extractUserIdFromToken } from "./jwtUtils";

interface AuthState {
  token: string | null;
  userId: string | null;
  setAuth: (token: string, userId: string) => void;
  logout: () => void;
}

// O cookie já mantém a sessão entre recargas. Remova a cópia de versões anteriores.
try {
  localStorage.removeItem("lifeos-auth");
} catch { /* Armazenamento bloqueado pelo navegador. */ }

const token = Cookies.get("auth_token") || null;
export const useAuthStore = create<AuthState>()((set) => ({
  token,
  userId: token ? extractUserIdFromToken(token) : null,
  setAuth: (token, userId) => {
    const resolved = extractUserIdFromToken(token) || userId;
    set({ token, userId: resolved });
  },
  logout: () => {
    cookieUtils.clearAll();
    set({ token: null, userId: null });
  },
}));
