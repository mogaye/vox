import React, { useState } from 'react';
import { Folder, FolderOpen, FolderPlus, Play, RefreshCw, Trash2 } from 'lucide-react';
import type { AudioTrack, AuthorizedFolder } from '../types/audio';
import { formatDateRelative, formatDuration, getDisplayTitle } from '../utils/format';

interface FoldersPageProps {
  folders: AuthorizedFolder[];
  tracks: AudioTrack[];
  onPickAndAddFolders: () => Promise<void>;
  onToggleFolderEnabled: (folderId: string, enabled: boolean) => Promise<void>;
  onRemoveFolder: (folderId: string) => Promise<void>;
  onScanNow: () => Promise<void>;
  onPlayTrack: (track: AudioTrack, queue?: AudioTrack[]) => void;
  onSelectTrack: (track: AudioTrack) => void;
}

export const FoldersPage: React.FC<FoldersPageProps> = ({
  folders,
  tracks,
  onPickAndAddFolders,
  onToggleFolderEnabled,
  onRemoveFolder,
  onScanNow,
  onPlayTrack,
  onSelectTrack,
}) => {
  const [selectedFolderPath, setSelectedFolderPath] = useState<string | null>(null);
  const [confirmRemoveFolder, setConfirmRemoveFolder] = useState<AuthorizedFolder | null>(null);

  // Regrouper par sous-dossier réel
  const subfolderMap = new Map<string, AudioTrack[]>();
  for (const t of tracks) {
    const list = subfolderMap.get(t.folderPath) ?? [];
    list.push(t);
    subfolderMap.set(t.folderPath, list);
  }
  const subfolders = Array.from(subfolderMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  const visibleTracks = selectedFolderPath ? subfolderMap.get(selectedFolderPath) ?? [] : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Dossiers autorisés & Vue par dossiers</h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Aether Audio accède uniquement aux emplacements que vous avez autorisés.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn" onClick={onScanNow}>
            <RefreshCw size={14} /> Rescanner maintenant
          </button>
          <button className="btn btn-primary" onClick={onPickAndAddFolders}>
            <FolderPlus size={15} /> Autoriser des dossiers
          </button>
        </div>
      </div>

      {/* Emplacements racines autorisés */}
      <div className="glass-card" style={{ padding: 18 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Emplacements autorisés ({folders.length})</h3>
        {folders.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Aucun dossier autorisé. Cliquez sur « Autoriser des dossiers » pour commencer.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {folders.map((f) => (
              <div
                key={f.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '10px 14px',
                  borderRadius: 11,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <FolderOpen size={18} color={f.existsOnDisk ? '#22d3ee' : '#f87171'} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      {f.name}{' '}
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 400 }}>
                        ({f.trackCount ?? 0} fichiers)
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {f.path} · Dernier scan : {formatDateRelative(f.lastScanAt)}
                      {f.existsOnDisk === false && ' · Dossier introuvable'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    className="btn"
                    style={{ fontSize: 12, padding: '5px 10px' }}
                    onClick={() => onToggleFolderEnabled(f.id, !f.enabled)}
                  >
                    {f.enabled ? 'Actif' : 'En pause'}
                  </button>
                  <button
                    className="btn btn-icon"
                    onClick={() => setConfirmRemoveFolder(f)}
                    title="Retirer de la bibliothèque (les fichiers sur le disque ne sont pas supprimés)"
                  >
                    <Trash2 size={14} color="#fca5a5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Vue par dossiers / sous-dossiers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) 2fr', gap: 18 }}>
        <div className="glass-card" style={{ padding: 14, maxHeight: 460, overflowY: 'auto' }}>
          <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 10 }}>
            Dossiers contenant de l’audio ({subfolders.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {subfolders.map(([folderPath, list]) => {
              const active = selectedFolderPath === folderPath;
              return (
                <button
                  key={folderPath}
                  className={`nav-item ${active ? 'active' : ''}`}
                  onClick={() => setSelectedFolderPath(folderPath)}
                  title={folderPath}
                >
                  <Folder size={15} color="#a78bfa" />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                    {folderPath.split(/[/\\]/).pop() || folderPath}
                  </span>
                  <span className="nav-badge">{list.length}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="glass-card" style={{ padding: 16, maxHeight: 460, overflowY: 'auto' }}>
          {!selectedFolderPath ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', marginTop: 40 }}>
              Sélectionnez un dossier à gauche pour parcourir ses fichiers audio.
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{selectedFolderPath.split(/[/\\]/).pop()}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{selectedFolderPath}</div>
                </div>
                {visibleTracks.length > 0 && (
                  <button className="btn btn-primary" onClick={() => onPlayTrack(visibleTracks[0], visibleTracks)}>
                    <Play size={14} /> Tout lire
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {visibleTracks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => {
                      onSelectTrack(t);
                      onPlayTrack(t, visibleTracks);
                    }}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: 'rgba(255,255,255,0.03)',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: 13 }}>{getDisplayTitle(t)}</span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {t.format} · {formatDuration(t.durationSec)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {confirmRemoveFolder && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 450 }}>
            <h3 style={{ marginTop: 0 }}>Retirer ce dossier autorisé ?</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
              Le dossier « {confirmRemoveFolder.name} » sera retiré de la bibliothèque Aether Audio.
              Vos fichiers originaux sur le disque resteront totalement intacts.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button className="btn" onClick={() => setConfirmRemoveFolder(null)}>
                Annuler
              </button>
              <button
                className="btn btn-primary"
                style={{ background: '#dc2626' }}
                onClick={async () => {
                  await onRemoveFolder(confirmRemoveFolder.id);
                  setConfirmRemoveFolder(null);
                }}
              >
                Retirer de la bibliothèque
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
