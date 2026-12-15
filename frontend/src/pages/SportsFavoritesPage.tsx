import { PageShell } from "@/components/ui/page-shell";
import { SportsFavoritesManager } from "@/components/sports/sports-favorites-manager";

export default function SportsFavoritesPage() {
  return (
    <PageShell className="os-favorites" maxWidth="7xl">
      <SportsFavoritesManager />
    </PageShell>
  );
}
