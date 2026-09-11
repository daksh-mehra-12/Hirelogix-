import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('UI Error Caught by Boundary:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="p-6 rounded-2xl bg-charcoal-900/90 border border-brand-danger/40 text-center space-y-4 max-w-md mx-auto my-4 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-brand-danger/10 border border-brand-danger/30 flex items-center justify-center text-brand-danger mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="font-display font-bold text-sm text-brand-primary">
              {this.props.title || 'Component Encountered an Issue'}
            </h4>
            <p className="text-xs text-brand-secondary leading-relaxed">
              {this.props.description || 'An unexpected rendering issue occurred. You can retry or close this section.'}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="px-4 py-2 rounded-xl btn-coral text-xs font-bold text-charcoal-950 flex items-center gap-1.5 mx-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Component</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
