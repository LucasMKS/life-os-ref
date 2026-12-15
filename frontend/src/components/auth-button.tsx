import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { accountName } from "@/lib/cookieUtils";
import { useAuthStore } from "@/lib/authStore";

export function AuthButton() {
  const logout = useAuthStore(state => state.logout);
  const navigate = useNavigate();
  const name = accountName() || "Minha conta";
  return (
    <div className="os-account">
      <span className="os-avatar" aria-hidden="true">{Array.from(name)[0].toUpperCase()}</span>
      <span className="truncate">{name}</span>
      <button type="button" title="Sair" aria-label="Sair" className="os-icon" onClick={() => {
        logout();
        navigate("/login", { replace: true });
      }}><LogOut size={18} /></button>
    </div>
  );
}
