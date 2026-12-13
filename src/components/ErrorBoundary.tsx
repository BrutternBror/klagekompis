import { Component, type ErrorInfo, type ReactNode } from 'react';

type State = { failed: boolean };

/** Shows a Norwegian error page instead of a blank screen if something crashes. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Only to the local console; nothing is sent anywhere.
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen">
        <h2>Noe gikk galt</h2>
        <p className="muted">
          Appen støtte på en feil. Dataene dine er trygt lagret på telefonen. Prøv å laste siden på
          nytt.
        </p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          Last inn på nytt
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            window.location.hash = '#/';
            window.location.reload();
          }}
        >
          Gå til forsiden
        </button>
      </main>
    );
  }
}
