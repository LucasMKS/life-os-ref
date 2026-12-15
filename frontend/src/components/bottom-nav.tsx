import { NavLink } from "react-router-dom";
import { Ellipsis } from "lucide-react";
import { daily, hobbies } from "./navigation";
import { AuthButton } from "./auth-button";
import { Dialog } from "./ui/dialog";

const primary = [daily[0], { ...hobbies[0], label: "F1" }, daily[1], hobbies[4]];
const secondary = [...daily.slice(2), ...hobbies.slice(1, 4)];

export function BottomNav({ pathname, more, toggle }: {
  pathname: string; more: boolean; toggle: (open: boolean) => void;
}) {
  return (
    <>
      <nav className="os-bottom" aria-label="Atalhos">
        {primary.map(({ to, label, icon: Icon }) => (
          <NavLink to={to} key={to}><Icon size={21} />{label}</NavLink>
        ))}
        <button type="button" aria-haspopup="dialog" aria-expanded={more}
          className={secondary.some(link => pathname.startsWith(link.to)) ? "active" : ""}
          onClick={() => toggle(true)}><Ellipsis size={21} />Mais</button>
      </nav>
      {more && <Dialog title="Mais módulos" variant="sheet" onClose={() => toggle(false)}>
        <nav className="os-more" aria-label="Outros módulos">
          {secondary.map(({ to, label, icon: Icon }) => (
            <NavLink to={to} key={to} onClick={() => toggle(false)}><Icon size={20} />{label}</NavLink>
          ))}
        </nav>
        <AuthButton />
      </Dialog>}
    </>
  );
}
