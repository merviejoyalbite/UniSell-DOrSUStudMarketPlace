import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong. Please reload the app.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App error boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="welcome-grid">
          <div className="container-auth" style={{ width: '100%' }}>
            <div className="card-solid empty-box" style={{ padding: 28 }}>
              <div className="empty-icon">
                <AlertTriangle size={26} />
              </div>
              <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>
                Something went wrong
              </h1>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', wordBreak: 'break-word' }}>
                {this.state.message}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => window.location.reload()}
              >
                <RotateCcw size={16} /> Reload UniSell
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
