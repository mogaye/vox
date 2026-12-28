import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, LogIn, UserPlus, X } from 'lucide-react';
import type { VoxUser } from '../types/vox';
import { createLocalProfile, getVoxClient, setStoredLocalProfile, setStoredToken } from '../api/client';
import { VoxLogo } from './VoxGraphics';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  usersCount: number;
  onAuthenticated: (user: VoxUser, token: string) => void;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode = 'register',
  onAuthenticated,
  onClose,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [useServerPassword, setUseServerPassword] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeErr, setShakeErr] = useState(false);

  const client = getVoxClient();

  const triggerShake = (msg: string) => {
    setError(msg);
    setShakeErr(true);
    setTimeout(() => setShakeErr(false), 320);
  };

  const makeHandleFromNames = (f: string, l: string): string => {
    const slug = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
        .slice(0, 18);
    const joined = [slug(f), slug(l)].filter(Boolean).join('.');
    return joined.length >= 2 ? joined : `membre_${Date.now().toString(36).slice(-4)}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      const cleanFirst = firstName.trim();
      const cleanLast = lastName.trim();
      if (!cleanFirst || !cleanLast) {
        triggerShake('Veuillez renseigner votre prénom et votre nom.');
        return;
      }

      if (!useServerPassword) {
        const localProfile = createLocalProfile(cleanFirst, cleanLast);
        setStoredToken(null);
        setStoredLocalProfile(localProfile);
        onAuthenticated(localProfile, '');
        return;
      }

      if (password.length < 6) {
        triggerShake('Le mot de passe doit contenir au moins 6 caractères.');
        return;
      }

      setBusy(true);
      try {
        const res = await client.voxRegister({
          handle: makeHandleFromNames(cleanFirst, cleanLast),
          displayName: `${cleanFirst} ${cleanLast}`,
          password,
          language: 'fr',
        });
        setStoredLocalProfile(null);
        setStoredToken(res.token);
        onAuthenticated(res.user, res.token);
      } catch (err) {
        triggerShake(err instanceof Error ? err.message : 'Erreur lors de la création du compte.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'login') {
      setBusy(true);
      try {
        const res = await client.voxLogin(identifier, password);
        setStoredLocalProfile(null);
        setStoredToken(res.token);
        onAuthenticated(res.user, res.token);
      } catch (err) {
        triggerShake(err instanceof Error ? err.message : 'Erreur d’authentification');
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal-panel ${shakeErr ? 'vox-shake' : ''}`}
        style={{ maxWidth: 440 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <VoxLogo size={30} subtitle="YOUR VOICE. YOUR WORLD." />
          <button className="btn btn-icon btn-ghost" onClick={onClose} aria-label="Fermer">
            <X size={17} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            className={`btn ${mode === 'register' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            <UserPlus size={15} /> Créer un compte
          </button>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            <LogIn size={15} /> Connexion
          </button>
        </div>

        {mode === 'forgot' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <KeyRound size={17} color="#20D9FF" /> Récupération locale
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              RESONO n’utilise pas d’authentification par e-mail pour le moment. Vous pouvez créer un
              nouveau profil instantané avec votre prénom et votre nom.
            </p>
            <button type="button" className="btn" onClick={() => setMode('register')}>
              <ArrowLeft size={14} /> Créer un profil
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {mode === 'register' ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input
                    className="select-input"
                    placeholder="Prénom"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    autoFocus
                    required
                  />
                  <input
                    className="select-input"
                    placeholder="Nom"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={useServerPassword}
                    onChange={(e) => {
                      setUseServerPassword(e.target.checked);
                      setError(null);
                    }}
                  />
                  <Lock size={13} /> Protéger mon compte avec un mot de passe (optionnel)
                </label>

                {useServerPassword && (
                  <input
                    className="select-input"
                    type="password"
                    placeholder="Mot de passe (6 caractères min.)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                )}
              </>
            ) : (
              <>
                <input
                  className="select-input"
                  placeholder="Identifiant (@pseudo)"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
                <input
                  className="select-input"
                  type="password"
                  placeholder="Mot de passe"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="vox-inline-link"
                    style={{ fontSize: 12 }}
                    onClick={() => setMode('forgot')}
                  >
                    Mot de passe oublié ?
                  </button>
                </div>
              </>
            )}

            {error && <div style={{ color: '#fb7185', fontSize: 12.5 }}>{error}</div>}

            <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: '100%', marginTop: 2 }}>
              {busy ? 'Validation…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
