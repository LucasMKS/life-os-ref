import { ReadingDashboard } from "@/components/reading/reading-page";
import { PageShell } from "@/components/ui/page-shell";

export default function ReadingHub() {
  return (
    <PageShell maxWidth="7xl">
      <ReadingDashboard />
    </PageShell>
  );
}
