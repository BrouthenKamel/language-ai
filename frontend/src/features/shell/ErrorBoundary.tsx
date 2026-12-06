import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";

interface Props {
  children: ReactNode;
}
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(e: Error, i: ErrorInfo) {
    console.error(e, i);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="font-serif text-5xl text-accent">¿?</div>
        <h1 className="font-serif text-2xl">Something broke on our side</h1>
        <p className="text-ink-2">{this.state.error.message}</p>
        <Button onClick={() => (this.setState({ error: null }), window.location.reload())}>Reload Pont</Button>
      </div>
    );
  }
}
