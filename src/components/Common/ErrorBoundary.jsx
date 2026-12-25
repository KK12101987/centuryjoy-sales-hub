import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import Watermark from './Watermark';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
    const msg = String(error?.message || '').toLowerCase();
    if (
      (msg.includes('dynamically imported module') || msg.includes('loading chunk')) &&
      typeof window !== 'undefined'
    ) {
      const lastReload = Number(sessionStorage.getItem('cj_chunk_reload') || 0);
      if (Date.now() - lastReload > 15000) {
        sessionStorage.setItem('cj_chunk_reload', String(Date.now()));
        window.location.reload();
      }
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6 relative">
          <div className="max-w-md w-full bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/40 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold">Operational View Alert</h2>
            <p className="text-xs text-slate-400">
              A temporary render interruption occurred: {this.state.error?.message || 'Unexpected view exception'}.
            </p>
            <button
              onClick={this.handleReload}
              className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-all inline-flex items-center space-x-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Dashboard</span>
            </button>
          </div>
          {/* Keep Watermark mounted so anti-tamper observer is never tripped during view errors */}
          <div className="fixed bottom-2 right-4 opacity-0 pointer-events-none">
            <Watermark />
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
