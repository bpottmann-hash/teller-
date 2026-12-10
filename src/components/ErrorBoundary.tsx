import { Component, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { reportError } from '../lib/errors';

/** Fängt Abstürze ab: statt weißem Bildschirm ein Hinweis mit „Neu laden“. Die Daten bleiben erhalten. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    reportError(error.message, `${error.stack ?? ''}\n${info.componentStack ?? ''}`);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="error-screen">
        <h1 className="page-title">Da ist etwas schiefgelaufen</h1>
        <p className="sub">Deine Einträge sind sicher gespeichert. Lade Teller neu – meist ist das Problem dann weg.</p>
        <button className="btn" onClick={() => location.reload()}><RotateCw size={18} /> Neu laden</button>
        <p className="small muted">Fehler: {this.state.error.message}</p>
      </div>
    );
  }
}
