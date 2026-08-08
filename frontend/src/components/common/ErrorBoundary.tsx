import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw, Home, AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Ambition Academy ErrorBoundary caught an error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg)',
          padding: '24px',
          color: 'var(--text)',
        }}>
          <div className="card" style={{ maxWidth: 480, width: '100%', padding: '36px', textAlign: 'center', boxShadow: 'var(--shadow-lg)' }}>
            <div style={{
              width: 60, height: 60, borderRadius: '50%',
              background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px auto', color: '#EF4444',
            }}>
              <AlertTriangle size={30} />
            </div>

            <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.4rem', marginBottom: 8 }}>
              Something went wrong
            </h2>

            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: 24, lineHeight: 1.6 }}>
              An unexpected display error occurred on this page. Click below to reload or return to your dashboard.
            </p>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
                className="btn-primary"
                style={{ padding: '10px 20px', fontSize: 14 }}
              >
                <RefreshCw size={16} /> Reload Page
              </button>

              <a
                href="/student"
                className="btn-secondary"
                style={{ padding: '10px 20px', fontSize: 14 }}
              >
                <Home size={16} /> Dashboard
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
