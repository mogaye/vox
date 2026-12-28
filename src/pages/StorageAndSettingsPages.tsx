import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  FolderOpen,
  HardDrive,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AppSettings,
  DuplicateGroup,
  StorageStats,
  TranscriptionModelStatus,
} from '../types/audio';
import type { VoxUser } from '../types/vox';
import { CATEGORY_LABELS } from '../types/audio';
import { formatBytes, formatDurationLong, getDisplayTitle } from '../utils/format';
import { getStoredToken, getVoxClient } from '../api/client';
import { ResonoBrandKitModal, ResonoMonogram } from '../components/ResonoLogo';

export const StoragePage: React.FC<{
  onRevealInFolder: (trackId: string) => void;
  onRemoveTrack: (trackId: string) => Promise<void>;
}> = ({ onRevealInFolder, onRemoveTrack }) => {
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);

  const load = async () => {
    const [st, dups] = await Promise.all([
      getVoxClient().getStorageStats(),
      getVoxClient().getDuplicateGroups(),
    ]);
    setStats(st);
    setDuplicates(dups);
  };

  useEffect(() => {
    load();
  }, []);

  if (!stats) return <div style={{ color: 'var(--text-muted)' }}>Chargement des statistiques...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
            <HardDrive size={21} color="#3b82f6" /> Gestion du stockage & Doublons
          </h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Vue réelle de l’empreinte disque, des formats, du cache local et des doublons potentiels.
          </div>
        </div>
        <button
          className="btn"
          onClick={async () => {
            await getVoxClient().clearTranscodeCache();
            await load();
          }}
        >
          <Trash2 size={14} /> Vider le cache de lecture ({formatBytes(stats.cacheSizeBytes)})
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <div className="glass-card stat-card">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Espace audio total</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>{formatBytes(stats.totalSizeBytes)}</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {stats.totalFiles} fichiers · {formatDurationLong(stats.totalDurationSec)}
          </div>
        </div>

        <div className="glass-card stat-card">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Doublons détectés</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4, color: stats.duplicateGroupCount > 0 ? '#fbbf24' : '#34d399' }}>
            {stats.duplicateGroupCount}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {formatBytes(stats.duplicateWastedBytes)} récupérables sur disque
          </div>
        </div>

        <div className="glass-card stat-card">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Modèles IA hors-ligne</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
            {formatBytes(stats.whisperModelSizeBytes)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Cache local Whisper</div>
        </div>

        <div className="glass-card stat-card">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Fichiers manquants</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
            {stats.missingFiles}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Déplacés ou supprimés du disque</div>
        </div>
      </div>

      {/* Répartition par formats & catégories */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
        <div className="glass-card" style={{ padding: 18 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Répartition par format</h3>
          {stats.formatBreakdown.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Aucune donnée</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stats.formatBreakdown.map((f) => (
                <div key={f.format} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>
                    <strong>{f.format}</strong> ({f.count} fichier{f.count > 1 ? 's' : ''})
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>{formatBytes(f.sizeBytes)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card" style={{ padding: 18 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Répartition par catégorie</h3>
          {stats.categoryBreakdown.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Aucune donnée</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stats.categoryBreakdown.map((c) => (
                <div key={c.category} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>
                    <strong>{CATEGORY_LABELS[c.category]}</strong> ({c.count})
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>{formatDurationLong(c.durationSec)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Groupes de doublons potentiels */}
      <div className="glass-card" style={{ padding: 18 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Copy size={16} color="#fbbf24" /> Doublons potentiels détectés ({duplicates.length})
        </h3>
        {duplicates.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Aucun doublon détecté dans votre bibliothèque.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {duplicates.map((grp) => (
              <div
                key={grp.contentHash}
                style={{
                  padding: 12,
                  borderRadius: 11,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(251,191,36,0.25)',
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8, color: '#fcd34d' }}>
                  {grp.tracks.length} exemplaires identiques · {formatBytes(grp.sizeBytes)} chacun
                </div>
                {grp.tracks.map((tr) => (
                  <div
                    key={tr.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 0',
                      fontSize: 12.5,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 500 }}>{getDisplayTitle(tr)}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{tr.path}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn" style={{ fontSize: 11.5, padding: '4px 8px' }} onClick={() => onRevealInFolder(tr.id)}>
                        <FolderOpen size={12} /> Dossier
                      </button>
                      <button
                        className="btn"
                        style={{ fontSize: 11.5, padding: '4px 8px', color: '#fca5a5' }}
                        onClick={async () => {
                          await onRemoveTrack(tr.id);
                          await load();
                        }}
                      >
                        Retirer de la bibliothèque
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const SettingsPage: React.FC<{
  settings: AppSettings;
  theme?: 'dark' | 'light';
  onChangeTheme?: (t: 'dark' | 'light') => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
}> = ({ settings, theme = 'dark', onChangeTheme, onUpdateSettings }) => {
  const [modelStatus, setModelStatus] = useState<TranscriptionModelStatus | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [webUrl, setWebUrl] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<VoxUser[]>([]);
  const [showBrandKit, setShowBrandKit] = useState(false);

  const refreshModel = () => {
    getVoxClient().getTranscriptionModelStatus().then(setModelStatus);
  };

  useEffect(() => {
    refreshModel();
    getVoxClient()
      .voxWebInfo()
      .then((info) => setWebUrl(info.url))
      .catch(() => {});
    const tk = getStoredToken();
    if (tk) {
      getVoxClient()
        .voxListBlockedUsers(tk)
        .then(setBlockedUsers)
        .catch(() => {});
    }
  }, [settings.whisperModel]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 820 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
          <SettingsIcon size={21} color="#4B3BFF" /> Paramètres & Confidentialité
        </h1>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Configuration de l’analyse locale, de la classification et de la reconnaissance vocale.
        </div>
      </div>

      {/* Identité visuelle RESONO (livrables SVG téléchargeables) */}
      <div
        className="glass-card"
        style={{
          padding: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <ResonoMonogram size={46} variant={theme === 'light' ? 'light' : 'color'} withContainer />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Identité visuelle RESONO</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Logo principal, monogramme R, icône mobile, monochrome et palette SVG.
            </div>
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowBrandKit(true)}>
          Ouvrir le kit de marque
        </button>
      </div>

      {showBrandKit && <ResonoBrandKitModal onClose={() => setShowBrandKit(false)} />}

      {/* Établi & Rempart : Apparence et blocages */}
      <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, fontSize: 15.5 }}>Établi & Rempart — Apparence et blocages</h3>
        {onChangeTheme && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 600 }}>Thème de l’interface RESONO</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Contraste lisible en mode sombre ou clair sans altérer vos photos ni affiches.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn ${theme === 'dark' ? 'btn-primary' : ''}`}
                onClick={() => onChangeTheme('dark')}
              >
                Sombre VOX
              </button>
              <button
                type="button"
                className={`btn ${theme === 'light' ? 'btn-primary' : ''}`}
                onClick={() => onChangeTheme('light')}
              >
                Clair lisible
              </button>
            </div>
          </div>
        )}

        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Comptes bloqués ({blockedUsers.length})</div>
          {blockedUsers.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Aucun compte bloqué actuellement.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {blockedUsers.map((u) => (
                <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                  <span>
                    {u.displayName} (@{u.handle})
                  </span>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '4px 10px', fontSize: 12 }}
                    onClick={async () => {
                      const tk = getStoredToken();
                      if (!tk) return;
                      await getVoxClient().voxToggleBlockUser(tk, u.id);
                      setBlockedUsers((prev) => prev.filter((x) => x.id !== u.id));
                    }}
                  >
                    Débloquer
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Analyse & Bibliothèque */}
      {webUrl && (
        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15.5 }}>Version Web responsive VOX</h3>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Accédez à votre plateforme VOX dans votre navigateur (PC, tablette ou mobile sur votre réseau) avec les
            mêmes comptes, publications, messages, collections et playlists :
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <code
              style={{
                padding: '7px 12px',
                borderRadius: 10,
                background: 'rgba(32,217,255,0.1)',
                border: '1px solid rgba(32,217,255,0.3)',
                color: '#20D9FF',
                fontSize: 13,
              }}
            >
              {webUrl}
            </code>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => getVoxClient().voxOpenExternalUrl(webUrl)}
            >
              Ouvrir la version Web
            </button>
          </div>
        </div>
      )}

      <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h3 style={{ margin: 0, fontSize: 15.5 }}>Analyse des fichiers locaux</h3>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 500 }}>Rescanner automatiquement au démarrage</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Détecte en arrière-plan les nouveaux fichiers et les fichiers déplacés ou supprimés.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoScanOnStart}
            onChange={(e) => onUpdateSettings({ autoScanOnStart: e.target.checked })}
          />
        </label>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 500 }}>Analyse acoustique du contenu sonore</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Décode un court extrait localement via FFmpeg pour distinguer la parole de la musique
              sans jamais se fier à la seule extension MP3.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.analyzeAcoustics}
            onChange={(e) => onUpdateSettings({ analyzeAcoustics: e.target.checked })}
          />
        </label>
      </div>

      {/* Transcription locale & Confidentialité */}
      <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={18} color="#34d399" />
          <h3 style={{ margin: 0, fontSize: 15.5 }}>Reconnaissance vocale locale (Whisper ONNX)</h3>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
          Par défaut, la transcription s’exécute <strong>100 % sur votre ordinateur</strong> grâce à
          Whisper ONNX. Aucun fichier audio n’est envoyé vers un serveur externe. Le premier
          téléchargement du modèle (~40 à 500 Mo selon la précision) permet ensuite de transcrire
          entièrement hors-ligne.
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Modèle local</div>
            <select
              className="select-input"
              style={{ width: '100%' }}
              value={settings.whisperModel}
              onChange={(e) =>
                onUpdateSettings({ whisperModel: e.target.value as AppSettings['whisperModel'] })
              }
            >
              <option value="Xenova/whisper-tiny">Whisper Tiny (Rapide, ~45 Mo)</option>
              <option value="Xenova/whisper-base">Whisper Base (Équilibré, ~85 Mo)</option>
              <option value="Xenova/whisper-small">Whisper Small (Haute précision, ~250 Mo)</option>
            </select>
          </div>

          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
              Langue par défaut
            </div>
            <select
              className="select-input"
              style={{ width: '100%' }}
              value={settings.defaultTranscriptionLanguage}
              onChange={(e) => onUpdateSettings({ defaultTranscriptionLanguage: e.target.value })}
            >
              <option value="auto">Détection automatique</option>
              <option value="fr">Français</option>
              <option value="en">Anglais</option>
              <option value="ar">Arabe</option>
              <option value="es">Espagnol</option>
              <option value="de">Allemand</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: 12.5, color: modelStatus?.downloaded ? '#34d399' : '#fcd34d' }}>
            {modelStatus?.message}
          </div>
          <button
            className="btn btn-primary"
            disabled={downloading}
            onClick={async () => {
              setDownloading(true);
              setMsg('Préparation du modèle local...');
              const res = await getVoxClient().downloadTranscriptionModel(settings.whisperModel);
              setDownloading(false);
              setMsg(res.ok ? 'Modèle local téléchargé et prêt hors-ligne !' : `Erreur : ${res.error}`);
              refreshModel();
            }}
          >
            <Download size={14} />
            {downloading
              ? 'Téléchargement...'
              : modelStatus?.downloaded
                ? 'Vérifier le modèle local'
                : 'Télécharger le modèle hors-ligne'}
          </button>
        </div>
        {msg && <div style={{ fontSize: 12.5, color: '#22d3ee' }}>{msg}</div>}
      </div>

      {/* Service externe facultatif */}
      <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={17} color="#fbbf24" />
          <h3 style={{ margin: 0, fontSize: 15.5 }}>Service externe facultatif (désactivé par défaut)</h3>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
          Uniquement si vous choisissez d’activer cette option et fournissez votre propre clé API,
          vous pourrez envoyer ponctuellement un fichier à un service compatible OpenAI Whisper.
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            type="checkbox"
            checked={settings.externalTranscriptionEnabled}
            onChange={(e) =>
              onUpdateSettings({
                externalTranscriptionEnabled: e.target.checked,
                externalApiProvider: e.target.checked ? 'openai_compatible' : 'none',
              })
            }
          />
          <span>Autoriser l’utilisation manuelle d’une API externe facultative</span>
        </label>

        {settings.externalTranscriptionEnabled && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              className="select-input"
              placeholder="Endpoint (ex: https://api.openai.com/v1/audio/transcriptions)"
              value={settings.externalApiEndpoint}
              onChange={(e) => onUpdateSettings({ externalApiEndpoint: e.target.value })}
            />
            <input
              className="select-input"
              type="password"
              placeholder="Clé API personnelle"
              value={settings.externalApiKey}
              onChange={(e) => onUpdateSettings({ externalApiKey: e.target.value })}
            />
            <input
              className="select-input"
              placeholder="Modèle (ex: whisper-1)"
              value={settings.externalApiModel}
              onChange={(e) => onUpdateSettings({ externalApiModel: e.target.value })}
            />
          </div>
        )}
      </div>
    </div>
  );
};
