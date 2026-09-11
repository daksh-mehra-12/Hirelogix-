import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export default function Toast({ toasts = [], onRemove }) {
  const getIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-brand-success flex-shrink-0" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-brand-warning flex-shrink-0" />;
      case 'error':
        return <AlertTriangle className="w-5 h-5 text-brand-danger flex-shrink-0" />;
      default:
        return <Info className="w-5 h-5 text-coral-accent flex-shrink-0" />;
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.2 } }}
            className="pointer-events-auto flex items-center gap-3 p-4 rounded-xl glass-panel border border-brand-border-dark shadow-2xl backdrop-blur-xl bg-charcoal-900/95"
            style={{
              boxShadow: '0 10px 35px -5px rgba(0, 0, 0, 0.6), 0 0 15px 1px rgba(255, 107, 74, 0.15)'
            }}
          >
            {getIcon(t.type)}
            <div className="text-xs font-medium text-brand-primary flex-1">{t.message}</div>
            {onRemove && (
              <button
                onClick={() => onRemove(t.id)}
                className="text-brand-muted hover:text-brand-primary transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
