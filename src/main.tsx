import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/dm-sans';
import './styles.css';
import './styles-enhancements.css';
import './styles-professional.css';
import App, { Output } from './App';
import { openWorkspace, WORKSPACE_DB_PATTERN } from './core/db';
import { AuthGate } from './components/AuthGate';
import { exposeMirrorReceiver } from './components/WebPowerPoint';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Lumen rendering error', error.name, info.componentStack); }
  render() { return this.state.error ? <div className="boot"><h1>No pudimos abrir este espacio.</h1><p>Tu biblioteca sigue guardada en este navegador. Recarga para volver a intentarlo.</p><button className="button primary" onClick={() => location.reload()}>Recargar Lumen</button></div> : this.props.children; }
}
const root = createRoot(document.getElementById('root')!);
const params = new URLSearchParams(location.search);
const output = params.get('output');
const workspace = params.get('ws') ?? '';
if (output && /^[a-zA-Z0-9-]{1,120}$/.test(output)) {
  // The projector window reads the same local workspace (account, guest or legacy) as the panel.
  try { if (WORKSPACE_DB_PATTERN.test(workspace)) openWorkspace(workspace); } catch { /* keep default */ }
  exposeMirrorReceiver();
  root.render(<Output sessionId={output} />);
} else root.render(<ErrorBoundary><AuthGate>{account => <App account={account} />}</AuthGate></ErrorBoundary>);
