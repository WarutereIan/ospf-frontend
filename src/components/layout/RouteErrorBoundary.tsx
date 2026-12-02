import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorState } from "@/components/ui/error-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { useT } from "@/i18n";
import { isChunkLoadError, reloadOnceForChunkError } from "@/lib/chunk-reload";

interface Props {
  children: ReactNode;
  /** Changing this (e.g. the pathname) clears a caught error. */
  resetKey?: string;
  /** Extra classes for the fallback (e.g. full-screen padding outside the shell). */
  className?: string;
}

interface State {
  error: unknown;
  reloading: boolean;
}

// eslint-disable-next-line react-refresh/only-export-components -- private fallback of the boundary below
function Fallback({ error, onRetry, className }: { error: unknown; onRetry: () => void; className?: string }) {
  const t = useT();
  const chunk = isChunkLoadError(error);
  const offline = chunk || (typeof navigator !== "undefined" && navigator.onLine === false);
  return (
    <ErrorState
      variant="page"
      className={className}
      error={offline ? new Error("Failed to fetch dynamically imported module") : error}
      title={offline ? t("common.errors.offlineTitle") : t("common.errors.boundaryTitle")}
      message={offline ? t("common.errors.offlineBody") : t("common.errors.boundaryBody")}
      onRetry={onRetry}
    />
  );
}

/**
 * Catches render errors in a route. A missing chunk after a deploy reloads the
 * page once automatically; otherwise shows "Something went wrong" / "No network"
 * with "Try again" (translated), never a blank screen; retries by itself when
 * the network comes back.
 */
export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { error: null, reloading: false };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    if (isChunkLoadError(error) && reloadOnceForChunkError()) {
      this.setState({ reloading: true });
      return;
    }
    console.error("[RouteErrorBoundary]", error, info.componentStack);
  }

  componentDidMount() {
    window.addEventListener("online", this.retryWhenOnline);
  }

  componentWillUnmount() {
    window.removeEventListener("online", this.retryWhenOnline);
  }

  /** Back online after a network failure: try again without waiting for a tap. */
  private retryWhenOnline = () => {
    if (this.state.error) this.retry();
  };

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null, reloading: false });
    }
  }

  private retry = () => {
    // A failed lazy import is cached by React: only a reload fetches it again.
    if (isChunkLoadError(this.state.error)) {
      window.location.reload();
      return;
    }
    this.setState({ error: null, reloading: false });
  };

  render() {
    if (this.state.reloading) return <PageSkeleton className={this.props.className} />;
    if (this.state.error) return <Fallback error={this.state.error} onRetry={this.retry} className={this.props.className} />;
    return this.props.children;
  }
}
