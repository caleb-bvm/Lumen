import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/dm-sans';
import './styles.css';
import './styles-enhancements.css';
import './styles-professional.css';
import App, { Output } from './App';
import { initialize } from './core/db';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Lumen rendering error', error.name, info.componentStack); }
  render() { return this.state.error ? <div className="boot"><h1>No pudimos abrir este espacio.</h1><p>Tu biblioteca sigue guardada en este navegador. Recarga para volver a intentarlo.</p><button className="button primary" onClick={() => location.reload()}>Recargar Lumen</button></div> : this.props.children; }
}
const root = createRoot(document.getElementById('root')!);
const output = new URLSearchParams(location.search).get('output');
if (output && /^[a-zA-Z0-9-]{1,120}$/.test(output)) root.render(<Output sessionId={output} />);
else initialize().then(() => root.render(<ErrorBoundary><App /></ErrorBoundary>)).catch(() => root.render(<div className="boot"><h1>No se pudo abrir el almacenamiento.</h1><p>Permite el almacenamiento de este sitio, comprueba el espacio disponible y recarga Lumen.</p><button className="button" onClick={() => location.reload()}>Volver a intentar</button></div>));
