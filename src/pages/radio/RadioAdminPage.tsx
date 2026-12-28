import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Edit3,
  Plus,
  Radio,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  RADIO_CATEGORIES,
  RADIO_CONTINENTS,
  type RadioAdminStats,
  type RadioAdminUserPlan,
  type RadioCategory,
  type RadioContinent,
  type RadioDuplicateGroup,
  type RadioImportResult,
  type RadioStation,
  type RadioStatus,
  type RadioSubmission,
} from '../../types/radio';
import type { VoxUser } from '../../types/vox';
import { radioClient } from '../../api/radioClient';

interface RadioAdminPageProps {
  currentUser: VoxUser | null;
  onCatalogChanged: () => void;
  onToast: (msg: string) => void;
}

type AdminSection = 'overview' | 'stations' | 'add' | 'import' | 'submissions' | 'duplicates' | 'plans';

const EMPTY_FORM = {
  name: '',
  country: '',
  city: '',
  continent: 'Afrique' as RadioContinent,
  language: '',
  category: 'Actualités' as RadioCategory,
  genre: '',
  logoUrl: '',
  streamUrl: '',
  websiteUrl: '',
  description: '',
  status: 'active' as RadioStatus,
};

function downloadTemplate(kind: 'csv' | 'json') {
  const content =
    kind === 'csv'
      ? 'name,country,city,continent,language,category,genre,streamUrl,logoUrl,websiteUrl,description,status\n'
      : JSON.stringify(
          [
            {
              name: '',
              country: '',
              city: '',
              continent: 'Afrique',
              language: '',
              category: 'Actualités',
              genre: '',
              streamUrl: '',
              logoUrl: '',
              websiteUrl: '',
              description: '',
              status: 'to_verify',
            },
          ],
          null,
          2
        );
  const blob = new Blob([content], { type: kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `resono-radio-modele.${kind}`;
  a.click();
  URL.revokeObjectURL(url);
}

export const RadioAdminPage: React.FC<RadioAdminPageProps> = ({
  currentUser,
  onCatalogChanged,
  onToast,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [stats, setStats] = useState<RadioAdminStats | null>(null);
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [stationsTotal, setStationsTotal] = useState(0);
  const [stationSearch, setStationSearch] = useState('');
  const [stationStatusFilter, setStationStatusFilter] = useState<RadioStatus | 'all'>('all');
  const [submissions, setSubmissions] = useState<RadioSubmission[]>([]);
  const [duplicates, setDuplicates] = useState<RadioDuplicateGroup[]>([]);
  const [usersList, setUsersList] = useState<VoxUser[]>([]);
  const [plansMap, setPlansMap] = useState<Map<string, RadioAdminUserPlan>>(new Map());

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [importFormat, setImportFormat] = useState<'csv' | 'json'>('csv');
  const [importContent, setImportContent] = useState('');
  const [importStatus, setImportStatus] = useState<RadioStatus>('to_verify');
  const [importResult, setImportResult] = useState<RadioImportResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyingBatch, setVerifyingBatch] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAll = useCallback(async () => {
    if (currentUser?.role !== 'admin') return;
    try {
      const [st, list, subs, dups, pl] = await Promise.all([
        radioClient.adminGetStats(),
        radioClient.adminListStations({
          query: stationSearch,
          status: stationStatusFilter,
          limit: 100,
          sort: 'recent',
        }),
        radioClient.adminListSubmissions('all'),
        radioClient.adminDetectDuplicates(),
        radioClient.adminListUserPlans(),
      ]);
      setStats(st);
      setStations(list.stations);
      setStationsTotal(list.total);
      setSubmissions(subs);
      setDuplicates(dups);
      setUsersList(pl.users);
      setPlansMap(new Map(pl.plans.map((p) => [p.userId, p])));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erreur chargement admin radio');
    }
  }, [currentUser?.role, onToast, stationSearch, stationStatusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="resono-radio-page">
        <div className="glass-card resono-radio-empty">
          <ShieldAlert size={40} color="#f59e0b" />
          <h2>Administration RESONO RADIO</h2>
          <p>
            Accès réservé au compte administrateur. Seul l’administrateur peut ajouter, modifier,
            importer en masse, vérifier les flux et valider les propositions de radios.
          </p>
        </div>
      </div>
    );
  }

  const handleSaveStation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        logoUrl: form.logoUrl.trim() || null,
        websiteUrl: form.websiteUrl.trim() || null,
      };
      if (editingId) {
        await radioClient.adminUpdateStation(editingId, payload);
        onToast('Station mise à jour.');
      } else {
        await radioClient.adminCreateStation(payload);
        onToast('Station ajoutée à RESONO RADIO.');
      }
      setForm({ ...EMPTY_FORM });
      setEditingId(null);
      setSection('stations');
      await loadAll();
      onCatalogChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erreur d’enregistrement');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifySingle = async (id: string) => {
    setVerifyingId(id);
    try {
      const res = await radioClient.adminVerifyStation(id);
      onToast(`${res.ok ? 'Flux OK' : 'À vérifier'} : ${res.message}`);
      await loadAll();
      onCatalogChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erreur vérification');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleVerifyBatch = async () => {
    const ids = stations.slice(0, 20).map((s) => s.id);
    if (ids.length === 0) return;
    setVerifyingBatch(true);
    try {
      const { results } = await radioClient.adminVerifyBatch(ids);
      const okCount = results.filter((r) => r.ok).length;
      onToast(`Vérification terminée : ${okCount}/${results.length} flux joignables.`);
      await loadAll();
      onCatalogChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erreur vérification groupée');
    } finally {
      setVerifyingBatch(false);
    }
  };

  const pendingSubs = submissions.filter((s) => s.status === 'pending');

  return (
    <div className="resono-radio-page">
      <div className="resono-radio-section-head">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={20} color="#20D9FF" /> Administration RESONO RADIO
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            Catalogue indépendant · Import massif CSV/JSON · Vérification des flux & doublons
          </p>
        </div>
        <button type="button" className="btn" onClick={loadAll}>
          <RefreshCw size={14} /> Actualiser
        </button>
      </div>

      {/* Onglets */}
      <div className="resono-admin-tabs">
        {(
          [
            ['overview', 'Vue d’ensemble'],
            ['stations', `Stations (${stats?.totalStations ?? 0})`],
            ['add', editingId ? 'Modifier une radio' : 'Ajouter une radio'],
            ['import', 'Import CSV / JSON'],
            ['submissions', `Propositions (${pendingSubs.length})`],
            ['duplicates', `Doublons (${duplicates.length})`],
            ['plans', 'Offres Premium'],
          ] as [AdminSection, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`btn ${section === id ? 'btn-primary' : ''}`}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Vue d'ensemble */}
      {section === 'overview' && stats && (
        <div className="resono-radio-kpi-grid">
          <div className="glass-card resono-radio-kpi">
            <span>Stations totales</span>
            <strong>{stats.totalStations}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Actives</span>
            <strong style={{ color: '#34d399' }}>{stats.activeStations}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>À vérifier</span>
            <strong style={{ color: '#fbbf24' }}>{stats.toVerifyStations}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Inactives</span>
            <strong style={{ color: '#fb7185' }}>{stats.inactiveStations}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Propositions en attente</span>
            <strong>{stats.pendingSubmissions}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Groupes de doublons</span>
            <strong>{stats.duplicateGroups}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Pays couverts</span>
            <strong>{stats.countriesCount}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Écoutes cumulées</span>
            <strong>{stats.totalPlays}</strong>
          </div>
        </div>
      )}

      {/* Liste des stations */}
      {section === 'stations' && (
        <section className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <input
              className="select-input"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Rechercher une station…"
              value={stationSearch}
              onChange={(e) => setStationSearch(e.target.value)}
            />
            <select
              className="select-input"
              value={stationStatusFilter}
              onChange={(e) => setStationStatusFilter(e.target.value as RadioStatus | 'all')}
            >
              <option value="all">Tous statuts</option>
              <option value="active">Active</option>
              <option value="to_verify">À vérifier</option>
              <option value="inactive">Inactive</option>
            </select>
            <button type="button" className="btn" onClick={handleVerifyBatch} disabled={verifyingBatch || stations.length === 0}>
              <Activity size={14} /> {verifyingBatch ? 'Vérification…' : 'Vérifier les 20 affichées'}
            </button>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {stationsTotal} station(s) correspondante(s)
          </div>

          <div className="resono-admin-table-wrap">
            <table className="resono-admin-table">
              <thead>
                <tr>
                  <th>Station</th>
                  <th>Pays / Continent</th>
                  <th>Catégorie</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {stations.map((st) => (
                  <tr key={st.id}>
                    <td>
                      <strong>{st.name}</strong>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {st.streamUrl}
                      </div>
                      {st.lastCheckMessage && (
                        <div style={{ fontSize: 11, color: st.lastCheckOk ? '#34d399' : '#fbbf24' }}>
                          {st.lastCheckMessage}
                        </div>
                      )}
                    </td>
                    <td>
                      {st.country}
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{st.continent}</div>
                    </td>
                    <td>{st.category}</td>
                    <td>
                      <select
                        className="select-input"
                        style={{ padding: '4px 8px', fontSize: 11.5 }}
                        value={st.status}
                        onChange={async (e) => {
                          await radioClient.adminUpdateStation(st.id, { status: e.target.value as RadioStatus });
                          onToast(`Statut de ${st.name} mis à jour.`);
                          loadAll();
                          onCatalogChanged();
                        }}
                      >
                        <option value="active">Active</option>
                        <option value="to_verify">À vérifier</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-icon btn-ghost"
                          title="Vérifier le flux audio"
                          disabled={verifyingId === st.id}
                          onClick={() => handleVerifySingle(st.id)}
                        >
                          <Activity size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon btn-ghost"
                          title="Modifier"
                          onClick={() => {
                            setEditingId(st.id);
                            setForm({
                              name: st.name,
                              country: st.country,
                              city: st.city,
                              continent: st.continent,
                              language: st.language,
                              category: st.category,
                              genre: st.genre,
                              logoUrl: st.logoUrl ?? '',
                              streamUrl: st.streamUrl,
                              websiteUrl: st.websiteUrl ?? '',
                              description: st.description,
                              status: st.status,
                            });
                            setSection('add');
                          }}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon btn-ghost"
                          title="Supprimer"
                          onClick={async () => {
                            await radioClient.adminDeleteStation(st.id);
                            onToast(`Station « ${st.name} » supprimée.`);
                            loadAll();
                            onCatalogChanged();
                          }}
                        >
                          <Trash2 size={14} color="#fb7185" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {stations.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                      Aucune station dans la base pour le moment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Ajout manuel / Modification */}
      {section === 'add' && (
        <form className="glass-card resono-radio-form" onSubmit={handleSaveStation}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Radio size={17} /> {editingId ? 'Modifier la station' : 'Ajouter une radio manuellement'}
          </h3>
          <div className="resono-radio-form-grid">
            <label>
              <span>Nom *</span>
              <input className="select-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label>
              <span>Pays *</span>
              <input className="select-input" required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            </label>
            <label>
              <span>Ville</span>
              <input className="select-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </label>
            <label>
              <span>Continent *</span>
              <select className="select-input" value={form.continent} onChange={(e) => setForm({ ...form, continent: e.target.value as RadioContinent })}>
                {RADIO_CONTINENTS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label>
              <span>Langue</span>
              <input className="select-input" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} />
            </label>
            <label>
              <span>Catégorie *</span>
              <select className="select-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as RadioCategory })}>
                {RADIO_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label>
              <span>Genre musical</span>
              <input className="select-input" value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} />
            </label>
            <label>
              <span>URL du flux audio direct *</span>
              <input className="select-input" required type="url" value={form.streamUrl} onChange={(e) => setForm({ ...form, streamUrl: e.target.value })} placeholder="https://…" />
            </label>
            <label>
              <span>URL du logo</span>
              <input className="select-input" type="url" value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://…" />
            </label>
            <label>
              <span>Site officiel</span>
              <input className="select-input" type="url" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} placeholder="https://…" />
            </label>
            <label>
              <span>Statut</span>
              <select className="select-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RadioStatus })}>
                <option value="active">Active</option>
                <option value="to_verify">À vérifier</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span>Description</span>
            <textarea className="select-input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            {editingId && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setEditingId(null);
                  setForm({ ...EMPTY_FORM });
                }}
              >
                Annuler
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={15} /> {saving ? 'Enregistrement…' : editingId ? 'Enregistrer' : 'Ajouter au catalogue'}
            </button>
          </div>
        </form>
      )}

      {/* Importation massive CSV & JSON */}
      {section === 'import' && (
        <section className="glass-card resono-radio-form">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Upload size={17} /> Importation massive CSV & JSON
              </h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                Importez des milliers de stations en une seule opération. Les doublons sont automatiquement détectés et ignorés.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={() => downloadTemplate('csv')}>
                <Download size={14} /> Modèle CSV
              </button>
              <button type="button" className="btn" onClick={() => downloadTemplate('json')}>
                <Download size={14} /> Modèle JSON
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <select className="select-input" value={importFormat} onChange={(e) => setImportFormat(e.target.value as 'csv' | 'json')}>
              <option value="csv">Format : CSV (virgule ou point-virgule)</option>
              <option value="json">Format : JSON</option>
            </select>
            <select className="select-input" value={importStatus} onChange={(e) => setImportStatus(e.target.value as RadioStatus)}>
              <option value="to_verify">Statut par défaut : À vérifier</option>
              <option value="active">Statut par défaut : Active</option>
              <option value="inactive">Statut par défaut : Inactive</option>
            </select>
            <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} /> Charger un fichier
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                setImportContent(text);
                if (file.name.toLowerCase().endsWith('.json')) setImportFormat('json');
                else setImportFormat('csv');
                e.target.value = '';
              }}
            />
          </div>

          <textarea
            className="select-input"
            rows={10}
            style={{ fontFamily: 'monospace', fontSize: 12 }}
            placeholder={
              importFormat === 'csv'
                ? 'name,country,city,continent,language,category,genre,streamUrl,logoUrl,websiteUrl,description,status'
                : '[{ "name": "...", "country": "...", "continent": "Afrique", "category": "Actualités", "streamUrl": "https://..." }]'
            }
            value={importContent}
            onChange={(e) => setImportContent(e.target.value)}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={importing || !importContent.trim()}
              onClick={async () => {
                setImporting(true);
                setImportResult(null);
                try {
                  const res = await radioClient.adminImport(importFormat, importContent, importStatus);
                  setImportResult(res);
                  onToast(`Import terminé : ${res.imported} ajoutée(s), ${res.duplicates} doublon(s).`);
                  await loadAll();
                  onCatalogChanged();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Erreur d’importation');
                } finally {
                  setImporting(false);
                }
              }}
            >
              <Upload size={15} /> {importing ? 'Importation…' : 'Lancer l’importation'}
            </button>
          </div>

          {importResult && (
            <div className="glass-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <strong>Résultat de l’import ({importResult.format.toUpperCase()})</strong>
              <div style={{ fontSize: 13, display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                <span>Lignes lues : <strong>{importResult.totalRows}</strong></span>
                <span style={{ color: '#34d399' }}>Importées : <strong>{importResult.imported}</strong></span>
                <span style={{ color: '#fbbf24' }}>Doublons ignorés : <strong>{importResult.duplicates}</strong></span>
                <span style={{ color: '#fb7185' }}>Ignorées/Erreurs : <strong>{importResult.skipped}</strong></span>
              </div>
              {importResult.errors.length > 0 && (
                <div style={{ maxHeight: 160, overflowY: 'auto', fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {importResult.errors.map((e, i) => (
                    <div key={i}>Ligne {e.row} : {e.reason}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Propositions des utilisateurs */}
      {section === 'submissions' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {submissions.length === 0 ? (
            <div className="glass-card resono-radio-empty">
              <CheckCircle2 size={32} color="var(--text-muted)" />
              <h3>Aucune proposition enregistrée</h3>
            </div>
          ) : (
            submissions.map((sub) => (
              <div key={sub.id} className="glass-card" style={{ padding: 16, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong>{sub.name}</strong>
                    <span className="resono-radio-tag">{sub.status}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {sub.country}{sub.city ? ` · ${sub.city}` : ''} · {sub.continent} · {sub.category}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3, wordBreak: 'break-all' }}>
                    {sub.streamUrl}
                  </div>
                  {sub.submittedByHandle && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      Proposée par @{sub.submittedByHandle}
                    </div>
                  )}
                </div>
                {sub.status === 'pending' && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={async () => {
                        try {
                          await radioClient.adminApproveSubmission(sub.id);
                          onToast(`« ${sub.name} » publiée dans RESONO RADIO.`);
                          await loadAll();
                          onCatalogChanged();
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Erreur');
                        }
                      }}
                    >
                      <CheckCircle2 size={14} /> Valider
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={async () => {
                        await radioClient.adminRejectSubmission(sub.id);
                        onToast('Proposition refusée.');
                        loadAll();
                      }}
                    >
                      <XCircle size={14} /> Refuser
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      )}

      {/* Doublons */}
      {section === 'duplicates' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {duplicates.length === 0 ? (
            <div className="glass-card resono-radio-empty">
              <Copy size={32} color="#34d399" />
              <h3>Aucun doublon détecté</h3>
              <p>Votre base RESONO RADIO est propre.</p>
            </div>
          ) : (
            duplicates.map((grp, idx) => (
              <div key={idx} className="glass-card" style={{ padding: 14 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>
                  {grp.reason === 'stream_url' ? 'Même URL de flux' : 'Même nom & pays'} : {grp.key}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {grp.stations.map((s) => (
                    <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                      <span>{s.name} ({s.country}) — {s.status}</span>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={async () => {
                          await radioClient.adminDeleteStation(s.id);
                          onToast('Doublon supprimé.');
                          loadAll();
                          onCatalogChanged();
                        }}
                      >
                        <Trash2 size={14} color="#fb7185" /> Supprimer
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Gestion Free / Premium */}
      {section === 'plans' && (
        <section className="glass-card" style={{ padding: 16 }}>
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Crown size={18} color="#f59e0b" /> Gestion des comptes Free & Premium
          </h3>
          <div className="resono-admin-table-wrap">
            <table className="resono-admin-table">
              <thead>
                <tr>
                  <th>Utilisateur</th>
                  <th>Rôle</th>
                  <th>Offre Radio</th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => {
                  const activePlan = plansMap.get(u.id)?.plan ?? 'free';
                  return (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.displayName}</strong> <span style={{ color: 'var(--text-muted)' }}>@{u.handle}</span>
                      </td>
                      <td>{u.role}</td>
                      <td>
                        <select
                          className="select-input"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          value={activePlan}
                          onChange={async (e) => {
                            const next = e.target.value === 'premium' ? 'premium' : 'free';
                            await radioClient.adminSetUserPlan(u.id, next);
                            onToast(`Offre de @${u.handle} passée en ${next.toUpperCase()}.`);
                            loadAll();
                          }}
                        >
                          <option value="free">FREE</option>
                          <option value="premium">PREMIUM</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
