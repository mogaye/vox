import React, { useCallback, useEffect, useState } from 'react';
import { AlarmClock, Check, Crown, Moon, Shield, Sparkles } from 'lucide-react';
import { FREE_FAVORITES_LIMIT, type RadioPlanInfo, type RadioStation } from '../../types/radio';
import type { VoxUser } from '../../types/vox';
import { radioClient } from '../../api/radioClient';

interface RadioPremiumPageProps {
  currentUser: VoxUser | null;
  sleepRemainingSec: number;
  onStartSleepTimer: (minutes: number | null) => void;
  onRefreshPlan: () => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  onToast: (msg: string) => void;
}

export const RadioPremiumPage: React.FC<RadioPremiumPageProps> = ({
  currentUser,
  sleepRemainingSec,
  onStartSleepTimer,
  onRefreshPlan,
  onOpenAuth,
  onOpenAdmin,
  onToast,
}) => {
  const [plan, setPlan] = useState<RadioPlanInfo | null>(null);
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [alarmEnabled, setAlarmEnabled] = useState(false);
  const [alarmTime, setAlarmTime] = useState('07:00');
  const [alarmStationId, setAlarmStationId] = useState('');

  const load = useCallback(async () => {
    const [p, st] = await Promise.all([
      radioClient.getPlan(),
      radioClient.listStations({ limit: 100 }),
    ]);
    setPlan(p);
    setStations(st.stations);
    setAlarmEnabled(p.alarm.enabled);
    setAlarmTime(p.alarm.timeHHMM);
    setAlarmStationId(p.alarm.stationId ?? '');
  }, []);

  useEffect(() => {
    load();
  }, [load, currentUser?.id]);

  const isPremium = plan?.plan === 'premium';

  return (
    <div className="resono-radio-page">
      <div className="resono-radio-section-head">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Crown size={21} color="#f59e0b" /> Offres Free & Premium
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            Votre offre actuelle :{' '}
            <strong style={{ color: isPremium ? '#f59e0b' : '#20D9FF' }}>
              {isPremium ? 'RESONO PREMIUM' : 'RESONO FREE'}
            </strong>
          </p>
        </div>
        {currentUser?.role === 'admin' && (
          <button type="button" className="btn" onClick={onOpenAdmin}>
            <Shield size={14} /> Gérer les comptes Premium
          </button>
        )}
      </div>

      {/* Comparatif Free / Premium */}
      <div className="resono-plans-grid">
        <div className={`glass-card resono-plan-card ${!isPremium ? 'current' : ''}`}>
          <div className="resono-plan-header">
            <h3>FREE</h3>
            <span>Inclus pour tous</span>
          </div>
          <ul>
            <li><Check size={15} /> Accès au catalogue mondial des radios</li>
            <li><Check size={15} /> Recherche et filtres multi-critères</li>
            <li><Check size={15} /> Écoute en direct (MP3, AAC, HLS)</li>
            <li><Check size={15} /> Classement par continents & catégories</li>
            <li><Check size={15} /> Jusqu’à {FREE_FAVORITES_LIMIT} radios favorites</li>
            <li><Check size={15} /> Historique récent (25 écoutes)</li>
          </ul>
        </div>

        <div className={`glass-card resono-plan-card premium ${isPremium ? 'current' : ''}`}>
          <div className="resono-plan-header">
            <h3><Sparkles size={16} /> PREMIUM</h3>
            <span>Expérience complète</span>
          </div>
          <ul>
            <li><Check size={15} /> Interface sans publicité</li>
            <li><Check size={15} /> Favoris illimités</li>
            <li><Check size={15} /> Listes de radios personnalisées</li>
            <li><Check size={15} /> Historique avancé & statistiques</li>
            <li><Check size={15} /> Minuteur de sommeil intégré</li>
            <li><Check size={15} /> Réveil automatique avec une radio</li>
          </ul>
          {!isPremium && (
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 10 }}>
              {currentUser
                ? 'L’activation Premium est gérée depuis le tableau de bord administrateur RESONO Radio.'
                : 'Connectez-vous pour associer votre statut Premium à votre compte.'}
            </div>
          )}
          {!currentUser && (
            <button type="button" className="btn btn-primary" onClick={onOpenAuth}>
              Se connecter
            </button>
          )}
        </div>
      </div>

      {/* Minuteur de sommeil */}
      <section className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Moon size={18} color="#20D9FF" /> Minuteur de sommeil
        </h3>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
          {sleepRemainingSec > 0
            ? `Arrêt automatique programmé dans ${Math.ceil(sleepRemainingSec / 60)} min ${sleepRemainingSec % 60}s.`
            : 'Arrêtez automatiquement la radio après la durée choisie.'}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[15, 30, 45, 60, 90].map((m) => (
            <button
              key={m}
              type="button"
              className="btn"
              disabled={!isPremium}
              onClick={() => onStartSleepTimer(m)}
            >
              {m} min
            </button>
          ))}
          {sleepRemainingSec > 0 && (
            <button type="button" className="btn" onClick={() => onStartSleepTimer(null)}>
              Annuler le minuteur
            </button>
          )}
        </div>
        {!isPremium && (
          <small style={{ color: '#f59e0b' }}>Disponible avec l’offre Premium.</small>
        )}
      </section>

      {/* Réveil radio */}
      <section className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlarmClock size={18} color="#f59e0b" /> Réveil avec une radio
        </h3>
        <div className="resono-radio-form-grid">
          <label>
            <span>Heure de réveil</span>
            <input
              type="time"
              className="select-input"
              disabled={!isPremium}
              value={alarmTime}
              onChange={(e) => setAlarmTime(e.target.value)}
            />
          </label>
          <label>
            <span>Station du réveil</span>
            <select
              className="select-input"
              disabled={!isPremium}
              value={alarmStationId}
              onChange={(e) => setAlarmStationId(e.target.value)}
            >
              <option value="">Choisir une radio…</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.country})
                </option>
              ))}
            </select>
          </label>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: isPremium ? 'pointer' : 'default' }}>
            <input
              type="checkbox"
              disabled={!isPremium}
              checked={alarmEnabled}
              onChange={(e) => setAlarmEnabled(e.target.checked)}
            />
            <span>Activer le réveil radio quotidien</span>
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!isPremium}
            onClick={async () => {
              try {
                await radioClient.saveAlarm({
                  enabled: alarmEnabled,
                  timeHHMM: alarmTime,
                  stationId: alarmStationId || null,
                });
                onRefreshPlan();
                onToast('Réveil radio enregistré.');
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Erreur');
              }
            }}
          >
            Enregistrer le réveil
          </button>
        </div>
      </section>
    </div>
  );
};
