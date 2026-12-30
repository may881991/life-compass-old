import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  handleReload = () => {
    this.setState({hasError: false, message: ''});
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {error?: string; path?: string};
        if (parsed?.error) {
          displayDetail = parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
        }
      } catch {
        // Plain text error message
      }

      return (
        <div className="min-h-screen bg-[#F5F1E9] text-[#1F241E] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#FCFBF8] border border-[#1F241E]/12 p-7 space-y-4">
            <p className="text-xs font-semibold text-[#B87B3E]">
              Life Compass · Powered by North Star IT Solution
            </p>
            <h1 className="font-sans text-2xl font-bold tracking-tight">Something interrupted this view</h1>
            <p className="text-xs text-[#1F241E]/70 leading-relaxed break-words">{displayDetail}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] hover:bg-[#2B3E31] transition-colors cursor-pointer"
            >
              Reload Life Compass
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
