import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Cambia al navegar: un error en una pantalla no bloquea las demás. */
  resetKey?: string;
}

interface State {
  error: Error | null;
}

const isChunkError = (e: Error) => /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch/i.test(e.message);

/** Evita la pantalla en blanco: muestra el error y cómo seguir. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Error en la interfaz", error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const offline = isChunkError(error);
    return (
      <div className="screen">
        <div className="empty" role="alert">
          <div style={{ fontSize: 44 }} aria-hidden>
            {offline ? "📡" : "🫣"}
          </div>
          <h2>{offline ? "No se pudo cargar esta parte" : "Algo salió mal"}</h2>
          <p className="muted">
            {offline
              ? "Parece que no hay conexión o hay una versión nueva de Lectia. Vuelve a cargar la app."
              : "Tus libros y tus notas están a salvo. Vuelve a cargar la app para continuar."}
          </p>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => window.location.reload()}>
              Volver a cargar
            </button>
            <button
              className="btn"
              onClick={() => {
                window.location.hash = "#/";
                this.setState({ error: null });
              }}
            >
              Ir a la biblioteca
            </button>
          </div>
          {!offline && (
            <details className="error-details">
              <summary>Detalles técnicos</summary>
              <pre>{String(error.stack ?? error.message).slice(0, 1200)}</pre>
            </details>
          )}
        </div>
      </div>
    );
  }
}
