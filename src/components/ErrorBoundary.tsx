import { Component, type ReactNode } from 'react';

/** Shown if a page fails. The language setting may be what broke, so it uses both languages. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-md p-8 text-lg leading-relaxed">
        <h1 className="mb-3 font-heading text-2xl font-extrabold">This page stopped working</h1>
        <p>No money moves in this demo. / En esta demo no se mueve dinero.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-5 min-h-12 rounded-xl bg-kelp-700 px-5 font-heading font-bold text-white">
          Reload / Recargar
        </button>
      </main>
    );
  }
}
