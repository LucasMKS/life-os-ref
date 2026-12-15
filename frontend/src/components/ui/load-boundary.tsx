import { Component, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";

// Keep the navigation and sibling widgets usable when a deferred chunk fails.
export class LoadBoundary extends Component<{ children: ReactNode; name: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="os-panel p-5 flex flex-col items-start justify-center gap-3" role="alert">
        <h2 className="font-semibold">Não foi possível carregar {this.props.name}.</h2>
        <p className="text-sm text-zinc-400">Confira sua conexão. Os outros módulos continuam acessíveis.</p>
        <button type="button" className="os-primary" onClick={() => window.location.reload()}>
          <RefreshCw size={16} /> Recarregar página
        </button>
      </section>
    );
  }
}
