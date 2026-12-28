import React, { useState } from 'react';
import { FolderPlus, ShieldCheck, Sparkles, Trash2, CheckCircle2, Disc3 } from 'lucide-react';
import type { AuthorizedFolder } from '../types/audio';
import { getVoxClient } from '../api/client';

interface OnboardingModalProps {
  folders: AuthorizedFolder[];
  onAddFolders: (paths: string[]) => Promise<void>;
  onRemoveFolder: (folderId: string) => Promise<void>;
  onStartFirstScan: () => Promise<void>;
  onSkipForNow: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  folders,
  onAddFolders,
  onRemoveFolder,
  onStartFirstScan,
  onSkipForNow,
}) => {
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePickFolders = async () => {
    setErrorMsg(null);
    const picked = await getVoxClient().pickFolders();
    if (picked.length > 0) {
      setBusy(true);
      try {
        await onAddFolders(picked);
      } catch (e) {
        setErrorMsg(e instanceof Error ? e.message : 'Erreur lors de l’ajout du dossier.');
      } finally {
        setBusy(false);
      }
    }
  };

  const handleLaunch = async () => {
    setBusy(true);
    try {
      await onStartFirstScan();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel" style={{ maxWidth: 660 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
          <div className="brand-orb" style={{ width: 48, height: 48, borderRadius: 15 }}>
            <Disc3 size={24} color="#fff" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>
              Bienvenue dans Aether Audio
            </h2>
            <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 13.5 }}>
              Votre bibliothèque audio locale intelligente, privée et organisée automatiquement.
            </p>
          </div>
        </div>

        <div
          className="glass-card"
          style={{
            padding: 16,
            marginBottom: 18,
            background: 'rgba(139, 92, 246, 0.08)',
            borderColor: 'rgba(139, 92, 246, 0.25)',
          }}
        >
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <ShieldCheck size={20} color="#22d3ee" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>
                100 % local — Aucun téléversement sur Internet :
              </strong>{' '}
              vos fichiers audio restent strictement sur votre appareil. Aether Audio accède
              uniquement aux dossiers que vous autorisez explicitement, extrait leurs métadonnées,
              analyse leurs caractéristiques sonores et construit automatiquement vos catégories et
              playlists intelligentes sans jamais modifier ni déplacer les originaux.
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            <span style={{ fontWeight: 600, fontSize: 14 }}>
              Dossiers audio autorisés ({folders.length})
            </span>
            <button className="btn" onClick={handlePickFolders} disabled={busy}>
              <FolderPlus size={16} color="#a78bfa" />
              Sélectionner des dossiers
            </button>
          </div>

          {errorMsg && (
            <div style={{ color: '#f87171', fontSize: 12.5, marginBottom: 8 }}>{errorMsg}</div>
          )}

          {folders.length === 0 ? (
            <div
              style={{
                border: '1px dashed rgba(148,163,184,0.28)',
                borderRadius: 12,
                padding: '22px 16px',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: 13,
              }}
            >
              Aucun dossier autorisé pour le moment. Cliquez sur « Sélectionner des dossiers » pour
              choisir un ou plusieurs emplacements sur votre PC (Musique, Téléchargements, Podcasts,
              Enregistrements...).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 190, overflowY: 'auto' }}>
              {folders.map((f) => (
                <div
                  key={f.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CheckCircle2 size={14} color="#22d3ee" />
                      {f.name}
                    </div>
                    <div
                      style={{
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {f.path}
                    </div>
                  </div>
                  <button
                    className="btn btn-icon btn-ghost"
                    title="Retirer ce dossier"
                    onClick={() => onRemoveFolder(f.id)}
                  >
                    <Trash2 size={15} color="#94a3b8" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 22 }}>
          <button className="btn btn-ghost" onClick={onSkipForNow} disabled={busy}>
            Configurer plus tard
          </button>
          <button
            className="btn btn-primary"
            disabled={folders.length === 0 || busy}
            onClick={handleLaunch}
          >
            <Sparkles size={16} />
            {busy ? 'Démarrage...' : 'Autoriser et analyser ma bibliothèque'}
          </button>
        </div>
      </div>
    </div>
  );
};
