import React, { useState } from 'react';
import {
  ArrowUpDown,
  Filter,
  LayoutGrid,
  LayoutList,
  List,
  ListPlus,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AudioTrack,
  FilterState,
  Playlist,
  SortField,
  SortState,
  TrackViewMode,
} from '../types/audio';
import { FilterBar } from '../components/FilterBar';
import { TrackList } from '../components/TrackList';

interface AllAudiosPageProps {
  allTracks: AudioTrack[];
  filteredTracks: AudioTrack[];
  filters: FilterState;
  sort: SortState;
  viewMode: TrackViewMode;
  interpretedSummary: string | null;
  snippetMatches: Record<string, { startSec: number; text: string }>;
  currentTrackId: string | null;
  isPlaying: boolean;
  playlists: Playlist[];
  onFiltersChange: (next: FilterState) => void;
  onSortChange: (next: SortState) => void;
  onViewModeChange: (mode: TrackViewMode) => void;
  onCreateFilteredPlaylist: () => void;
  onSelectTrack: (track: AudioTrack) => void;
  onPlayTrack: (track: AudioTrack, startAtSec?: number) => void;
  onTogglePlayPause: () => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleListenLater: (trackId: string) => void;
  onAddToQueue: (tracks: AudioTrack[]) => void;
  onAddToPlaylist: (playlistId: string, trackIds: string[]) => void;
  onRevealInFolder: (trackId: string) => void;
  onRequestRename: (track: AudioTrack) => void;
  onRequestRemove: (track: AudioTrack) => void;
}

export const AllAudiosPage: React.FC<AllAudiosPageProps> = ({
  allTracks,
  filteredTracks,
  filters,
  sort,
  viewMode,
  interpretedSummary,
  snippetMatches,
  currentTrackId,
  isPlaying,
  playlists,
  onFiltersChange,
  onSortChange,
  onViewModeChange,
  onCreateFilteredPlaylist,
  onSelectTrack,
  onPlayTrack,
  onTogglePlayPause,
  onToggleFavorite,
  onToggleListenLater,
  onAddToQueue,
  onAddToPlaylist,
  onRevealInFolder,
  onRequestRename,
  onRequestRemove,
}) => {
  const [showFilters, setShowFilters] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkPlaylistId, setBulkPlaylistId] = useState('');

  const customPlaylists = playlists.filter((p) => p.kind === 'custom');

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* En-tête */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Tous les audios</h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {filteredTracks.length} fichier{filteredTracks.length > 1 ? 's' : ''} affiché
            {filteredTracks.length !== allTracks.length ? ` sur ${allTracks.length}` : ''}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {filteredTracks.length > 0 && (
            <button
              className="btn btn-primary"
              onClick={() => onPlayTrack(filteredTracks[0])}
            >
              <Play size={14} /> Tout lire
            </button>
          )}

          <button
            className="btn"
            style={{
              background: showFilters ? 'rgba(139,92,246,0.22)' : undefined,
              borderColor: showFilters ? 'rgba(139,92,246,0.5)' : undefined,
            }}
            onClick={() => setShowFilters((v) => !v)}
          >
            <Filter size={14} color="#22d3ee" /> Filtres
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <ArrowUpDown size={14} color="#94a3b8" />
            <select
              className="select-input"
              value={sort.field}
              onChange={(e) => onSortChange({ ...sort, field: e.target.value as SortField })}
            >
              <option value="addedAt">Tri : Date d’ajout</option>
              <option value="title">Tri : Titre</option>
              <option value="durationSec">Tri : Durée</option>
              <option value="sizeBytes">Tri : Taille</option>
              <option value="modifiedAtFs">Tri : Date fichier</option>
              <option value="lastPlayedAt">Tri : Dernière écoute</option>
              <option value="playCount">Tri : Plus écoutés</option>
              <option value="category">Tri : Catégorie</option>
              <option value="format">Tri : Format</option>
            </select>
            <button
              className="btn"
              style={{ padding: '6px 9px', fontSize: 12 }}
              onClick={() =>
                onSortChange({ ...sort, direction: sort.direction === 'asc' ? 'desc' : 'asc' })
              }
              title="Inverser l’ordre de tri"
            >
              {sort.direction === 'asc' ? '↑' : '↓'}
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              background: 'rgba(255,255,255,0.04)',
              borderRadius: 10,
              padding: 3,
              border: '1px solid var(--border-subtle)',
            }}
          >
            <button
              className="btn btn-icon btn-ghost"
              style={{ background: viewMode === 'list' ? 'rgba(139,92,246,0.28)' : undefined }}
              onClick={() => onViewModeChange('list')}
              title="Liste détaillée"
            >
              <List size={15} />
            </button>
            <button
              className="btn btn-icon btn-ghost"
              style={{ background: viewMode === 'grid' ? 'rgba(139,92,246,0.28)' : undefined }}
              onClick={() => onViewModeChange('grid')}
              title="Grille de cartes"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              className="btn btn-icon btn-ghost"
              style={{ background: viewMode === 'compact' ? 'rgba(139,92,246,0.28)' : undefined }}
              onClick={() => onViewModeChange('compact')}
              title="Vue compacte"
            >
              <LayoutList size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Résumé de la requête intelligente */}
      {interpretedSummary && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 12px',
            borderRadius: 10,
            background: 'rgba(34,211,238,0.1)',
            border: '1px solid rgba(34,211,238,0.3)',
            fontSize: 12.5,
            color: '#67e8f9',
            alignSelf: 'flex-start',
          }}
        >
          <Sparkles size={14} />
          Recherche interprétée : {interpretedSummary}
        </div>
      )}

      {/* Panneau de filtres avancés */}
      {showFilters && (
        <FilterBar
          filters={filters}
          allTracks={allTracks}
          onChange={onFiltersChange}
          onCreateFilteredPlaylist={onCreateFilteredPlaylist}
        />
      )}

      {/* Barre de sélection multiple */}
      {selectedIds.length > 0 && (
        <div
          className="glass-card"
          style={{
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            borderColor: 'rgba(34,211,238,0.45)',
          }}
        >
          <span style={{ fontWeight: 600, fontSize: 13 }}>
            {selectedIds.length} fichier{selectedIds.length > 1 ? 's' : ''} sélectionné
            {selectedIds.length > 1 ? 's' : ''}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn"
              onClick={() => {
                const chosen = filteredTracks.filter((t) => selectedIds.includes(t.id));
                onAddToQueue(chosen);
                setSelectedIds([]);
              }}
            >
              <ListPlus size={14} /> Ajouter à la file
            </button>

            {customPlaylists.length > 0 && (
              <>
                <select
                  className="select-input"
                  value={bulkPlaylistId}
                  onChange={(e) => setBulkPlaylistId(e.target.value)}
                >
                  <option value="">Choisir une playlist...</option>
                  {customPlaylists.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-primary"
                  disabled={!bulkPlaylistId}
                  onClick={() => {
                    onAddToPlaylist(bulkPlaylistId, selectedIds);
                    setSelectedIds([]);
                    setBulkPlaylistId('');
                  }}
                >
                  Ajouter à la playlist
                </button>
              </>
            )}

            <button className="btn btn-ghost" onClick={() => setSelectedIds([])}>
              <X size={14} /> Tout désélectionner
            </button>
          </div>
        </div>
      )}

      <TrackList
        tracks={filteredTracks}
        viewMode={viewMode}
        currentTrackId={currentTrackId}
        isPlaying={isPlaying}
        selectedIds={selectedIds}
        playlists={playlists}
        snippetMatches={snippetMatches}
        onToggleSelect={toggleSelect}
        onSelectTrackForInspector={onSelectTrack}
        onPlayTrack={onPlayTrack}
        onTogglePlayPause={onTogglePlayPause}
        onToggleFavorite={onToggleFavorite}
        onToggleListenLater={onToggleListenLater}
        onAddToQueue={onAddToQueue}
        onAddToPlaylist={onAddToPlaylist}
        onRevealInFolder={onRevealInFolder}
        onRequestRename={onRequestRename}
        onRequestRemove={onRequestRemove}
      />
    </div>
  );
};
