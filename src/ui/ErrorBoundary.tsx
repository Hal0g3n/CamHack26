import { Component, type ReactNode } from 'react';

/**
 * Shows `fallback` if rendering below fails, such as when a part of the app cannot be downloaded
 * (offline, or replaced by a newer release). React keeps a failed lazy load, so only a reload helps.
 */
export class ErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** A plain message with a reload button. */
export function ReloadMessage({ text }: { text: string }) {
  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-2 p-4">
      <p>{text}</p>
      <button type="button" className="min-h-12 underline" onClick={() => window.location.reload()}>
        Reload
      </button>
    </div>
  );
}
