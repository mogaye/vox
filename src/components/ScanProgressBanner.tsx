import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Loader2, Pause, Play, X } from 'lucide-react';
import type { ScanProgress } from '../types/audio';

interface ScanProgressBannerProps {
  progress: ScanProgress;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
}

export const ScanProgressBanner: React.FC<ScanProgressBannerProps> = ({
  progress,
  onPause,
  onResume,
  onCancel,
}) => {
  const [showErrors, setShowErrors] = useState(false);

  if (progress.status === 'idle') return null;
  if (progress.status === 'completed' && progress.errorCount === 0) return null;

  const pct =
    progress.detectedCount > 0
      ? Math.min(100, Math.round((progress.analyzedCount / progress.detectedCount) * 100))
      : 0;

  return (
    <div
      style={{
        margin: '12px 28px 0',
        padding: '12px 16px',
        borderRadius: 14,
        background: 'rgba(20, 24, 38, 0.9)',
        border: '1px solid rgba(34, 211, 238, 0.25)',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {progress.status === 'scanning' ? (
            <Loader2 size={17} color="#22d3ee" className="spin" />
          ) : (
            <AlertTriangle size={17} color="#fbbf24" />
          )}
          <div style={{ fontSize: 13 }}>
            <strong>
              {progress.status === 'scanning'
                ? 'Analyse locale en cours'
                : progress.status === 'paused'
                  ? 'Analyse mise en pause'
                  : 'Analyse terminée avec avertissements'}
            </strong>
            <span style={{ color: 'var(--text-secondary)', marginLeft: 10 }}>
              {progress.detectedCount} détectés · {progress.analyzedCount} analysés ·{' '}
              {progress.classifiedCount} classés
              {progress.errorCount > 0 ? ` · ${progress.errorCount} erreur(s)` : ''}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {progress.errorCount > 0 && (
            <button
              className="btn"
              style={{ padding: '4px 9px', fontSize: 12 }}
              onClick={() => setShowErrors((v) => !v)}
            >
              Erreurs ({progress.errorCount})
              {showErrors ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
          {progress.status === 'scanning' && (
            <>
              <button className="btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={onPause}>
                <Pause size={13} /> Pause
              </button>
              <button className="btn btn-icon" style={{ padding: 5 }} onClick={onCancel} title="Annuler">
                <X size={14} />
              </button>
            </>
          )}
          {progress.status === 'paused' && (
            <button
              className="btn btn-primary"
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={onResume}
            >
              <Play size={13} /> Reprendre
            </button>
          )}
        </div>
      </div>

      {progress.status === 'scanning' && (
        <div>
          <div
            style={{
              height: 5,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.08)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #8b5cf6, #22d3ee)',
                transition: 'width 0.25s ease',
              }}
            />
          </div>
          {progress.currentFile && (
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
              Fichier : {progress.currentFile} ({pct} %)
            </div>
          )}
        </div>
      )}

      {showErrors && progress.errors.length > 0 && (
        <div
          style={{
            maxHeight: 110,
            overflowY: 'auto',
            fontSize: 12,
            color: '#fca5a5',
            background: 'rgba(0,0,0,0.3)',
            padding: 8,
            borderRadius: 8,
          }}
        >
          {progress.errors.map((err, i) => (
            <div key={i}>
              <strong>{err.path}</strong> : {err.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
