import {
  Bell, BookOpen, Clapperboard, Flag, Gamepad2, House, NotebookPen, Plane,
  Trophy, WalletCards, type LucideIcon,
} from "lucide-react";

export type Destination = { to: string; label: string; icon: LucideIcon; keywords?: string };

export const daily = [
  { to: "/", label: "Início", icon: House, keywords: "painel hoje dashboard clima widgets" },
  { to: "/notes", label: "Notas", icon: NotebookPen, keywords: "anotações escrever" },
  { to: "/finance", label: "Finanças", icon: WalletCards, keywords: "assinaturas gastos pagamentos" },
  { to: "/travel", label: "Viagens", icon: Plane, keywords: "roteiro planejamento" },
];
export const hobbies = [
  { to: "/f1", label: "Fórmula 1", icon: Flag, keywords: "f1 corrida gp pilotos" },
  { to: "/sports", label: "Esportes", icon: Trophy, keywords: "times futebol ligas" },
  { to: "/media", label: "Filmes e séries", icon: Clapperboard, keywords: "mídia episódio watchlist cinema" },
  { to: "/gaming", label: "Jogos", icon: Gamepad2, keywords: "gaming steam twitch dvr" },
  { to: "/reading", label: "Leitura", icon: BookOpen, keywords: "livros estante biblioteca" },
];
export const destinations: Destination[] = [
  ...daily, ...hobbies,
  { to: "/notifications", label: "Notificações", icon: Bell, keywords: "avisos alertas lembretes" },
  { to: "/sports/favoritos", label: "Favoritos de esportes", icon: Trophy },
];
