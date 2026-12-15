import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Bell, Check, Moon, PanelLeft, Search, Sun, Eclipse } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/lib/authStore";
import { notificationApi } from "@/lib/api";
import { applyTheme, preference, remember, themes, type Theme } from "@/lib/preferences";
import { LoadBoundary } from "./ui/load-boundary";
import { AuthButton } from "./auth-button";
import { BottomNav } from "./bottom-nav";
import { Brand } from "./brand";
import { QuickSearch } from "./quick-search";
import { Dialog } from "./ui/dialog";
import { daily, hobbies, destinations } from "./navigation";

const sections = [
  { name: "Dia a dia", links: daily },
  { name: "Interesses", links: hobbies },
];
const themeIcons = { light: Sun, dark: Moon, oled: Eclipse };

function NotificationLink() {
  const { data: count = 0 } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: notificationApi.unreadCount,
    refetchInterval: 60_000,
  });
  return <NavLink to="/notifications" className="os-icon relative" aria-label={count ? "Notificações, " + count + (count === 1 ? " não lida" : " não lidas") : "Notificações"}>
    <Bell size={19} />
    {count > 0 && <span className="os-unread">{count > 99 ? "99+" : count}</span>}
  </NavLink>;
}

type FrameProps = { children: ReactNode; theme: Theme; setTheme: (value: Theme) => void };

function Workspace({ children, theme, setTheme }: FrameProps) {
  const { pathname, search } = useLocation();
  const [compact, setCompact] = useState(() => preference("lifeos:rail") === "small");
  const [dialog, setDialog] = useState<"search" | "theme" | "more" | null>(null);
  const ThemeIcon = themeIcons[theme];
  const close = () => setDialog(null);

  useEffect(() => {
    const title = destinations.find(link => link.to === pathname) ??
      destinations.find(link => pathname.startsWith(link.to + "/"));
    document.title = (title?.label ?? "Início") + " · Life OS";
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, search]);

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !e.repeat) {
        if (document.querySelector("dialog[open], [aria-modal=true]")) return;
        e.preventDefault();
        setDialog("search");
      }
    }
    const dismiss = () => setDialog(null);
    window.addEventListener("keydown", shortcut);
    window.addEventListener("popstate", dismiss);
    return () => {
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("popstate", dismiss);
    };
  }, []);

  return (
    <div className={compact ? "os-workspace os-compact" : "os-workspace"}>
      <a href="#os-content" className="os-skip">Ir para o conteúdo</a>
      <aside className="os-rail">
        <Link className="os-logo" aria-label="Life OS" to="/"><Brand /></Link>
        <nav aria-label="Navegação principal">
          {sections.map(section => (
            <div key={section.name}>
              <p>{section.name}</p>
              {section.links.map(({ to, icon: Icon, label }) => (
                <NavLink key={to} to={to} title={label} aria-label={label}>
                  <Icon size={19} /><span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <AuthButton />
      </aside>
      <header className="os-toolbar">
        <Link className="os-mobile-logo" to="/" aria-label="Life OS"><Brand /></Link>
        <button type="button" className="os-icon os-collapse" aria-expanded={!compact}
          aria-label={compact ? "Expandir menu" : "Recolher menu"}
          onClick={() => {
            remember("lifeos:rail", compact ? "large" : "small");
            setCompact(!compact);
          }}><PanelLeft size={19} /></button>
        <button className="os-search" aria-label="Busca rápida" aria-keyshortcuts="Control+k Meta+k" onClick={() => setDialog("search")}>
          <Search size={18} /><span>Buscar no Life OS</span><kbd>Ctrl K</kbd>
        </button>
        <button className="os-icon" onClick={() => setDialog("theme")} title="Aparência" aria-label="Aparência"><ThemeIcon size={19} /></button>
        <NotificationLink />
      </header>
      <div id="os-content" tabIndex={-1}>
        <LoadBoundary key={pathname} name="esta página">{children}</LoadBoundary>
      </div>
      <BottomNav more={dialog === "more"} pathname={pathname} toggle={open => setDialog(open ? "more" : null)} />
      {dialog === "search" && <QuickSearch close={close} />}
      {dialog === "theme" && <Dialog title="Aparência" onClose={close}>
        <div className="os-themes">
          {(Object.keys(themes) as Theme[]).map(value => {
            const Icon = themeIcons[value];
            return <button key={value} aria-pressed={theme === value} onClick={() => {
              applyTheme(value);
              remember("lifeos:theme", value);
              setTheme(value);
            }}><Icon size={19} />{themes[value]}{theme === value && <Check size={18} />}</button>;
          })}
        </div>
      </Dialog>}
    </div>
  );
}

export function AppFrame({ children, ...props }: FrameProps) {
  const { pathname } = useLocation();
  const userId = useAuthStore(state => state.userId);
  if (pathname === "/login" || pathname === "/auth/callback") return <>{children}</>;
  return <Workspace key={userId} {...props}>{children}</Workspace>;
}
