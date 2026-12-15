import { Brand } from "@/components/brand";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/lib/authStore";
import { authService } from "@/lib/api";
import { cookieUtils } from "@/lib/cookieUtils";
import { extractUserIdFromToken } from "@/lib/jwtUtils";
import { isTokenExpired, sanitizeUrl } from "@/lib/security";
import { Lock, Mail, Loader2, Eye, EyeOff } from "lucide-react";

const REGISTER_URL = sanitizeUrl(
  `https://filmes.lucasmks.com.br/login?callbackUrl=${encodeURIComponent(
    "https://lifeos.lucasmks.com.br/auth/callback",
  )}&action=register`,
);
const RESET_PASSWORD_URL = sanitizeUrl(
  "https://filmes.lucasmks.com.br/reset-password",
);

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const setAuth = useAuthStore((state) => state.setAuth);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Preencha email e senha.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await authService.login({
        email: trimmedEmail,
        password,
      });

      const token = response?.token;
      if (!token || isTokenExpired(token)) {
        throw new Error("Sessão inválida ou expirada recebida do servidor.");
      }

      let userId =
        response.user?.id != null ? String(response.user.id) : null;

      if (!userId) {
        userId = extractUserIdFromToken(token);
      }

      if (!userId?.trim()) {
        throw new Error("Não foi possível identificar a conta. Tente entrar de novo.");
      }
      cookieUtils.setAuthToken(token);

      if (response.user) {
        cookieUtils.setUserData(response.user);
      }

      setAuth(token, userId);
      navigate("/", { replace: true });
    } catch (err: any) {
      const message =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Erro ao fazer login";
      setError(typeof message === "string" ? message : "Erro ao fazer login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="os-login">
      <div className="os-login-card">
        <Brand />
        <h1>Entrar no Life OS</h1>
        <p>Use sua conta integrada do LMS Filmes.</p>
        {error && (
          <div
            role="alert"
            className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs sm:text-sm px-3.5 py-2.5 rounded-xl mb-5 text-center"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-zinc-400 mb-1.5"
            >
              E-mail
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                <Mail className="w-4 h-4" />
              </div>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-canvas border border-white/[0.08] rounded-xl text-zinc-100 placeholder:text-zinc-600 focus:border-white/25 outline-none transition-colors"
                placeholder="seu@email.com"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-zinc-400 mb-1.5"
            >
              Senha
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                <Lock className="w-4 h-4" />
              </div>
              <input
                id="login-password"
                type={revealed ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-canvas border border-white/[0.08] rounded-xl text-zinc-100 placeholder:text-zinc-600 focus:border-white/25 outline-none transition-colors"
                placeholder="••••••••"
                required
              />
              <button type="button" className="os-icon absolute right-1 top-1/2 -translate-y-1/2" aria-label={revealed ? "Ocultar senha" : "Mostrar senha"} onClick={() => setRevealed(!revealed)}>
                {revealed ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-zinc-100 text-zinc-950 hover:bg-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed mt-2"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Entrando…</>
            ) : (
              "Entrar"
            )}
          </button>
        </form>

        <div className="mt-6 space-y-2.5">
          <div className="relative flex items-center">
            <div className="flex-1 border-t border-white/[0.06]" />
            <span className="mx-3 text-[11px] uppercase tracking-wider text-zinc-500">
              ou
            </span>
            <div className="flex-1 border-t border-white/[0.06]" />
          </div>

          {REGISTER_URL && (
            <a
              href={REGISTER_URL}
              rel="noopener noreferrer"
              className="block w-full py-2.5 px-4 bg-white/[0.05] text-zinc-200 border border-white/[0.08] hover:bg-white/[0.1] text-sm font-medium rounded-xl transition-colors text-center"
            >
              Criar conta
            </a>
          )}

          {RESET_PASSWORD_URL && (
            <a
              href={RESET_PASSWORD_URL}
              rel="noopener noreferrer"
              className="block w-full py-2 px-4 text-zinc-500 hover:text-zinc-300 text-xs text-center transition-colors rounded-xl hover:bg-white/[0.03]"
            >
              Esqueci minha senha
            </a>
          )}
        </div>
      </div>
    </main>
  );
}
