import React, { useState } from 'react';
import { LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import type { VoxUser } from '../types/vox';
import { getVoxClient, setStoredToken } from '../api/client';
import { VoxLogo } from './VoxGraphics';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  usersCount: number;
  onAuthenticated: (user: VoxUser, token: string) => void;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode = 'login',
  usersCount,
  onAuthenticated,
  onClose,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('France');
  const [language, setLanguage] = useState('fr');
  const [bio, setBio] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const client = getVoxClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await client.voxRegister({
          handle,
          displayName,
          email,
          password,
          country,
          language,
          bio,
        });
        setStoredToken(res.token);
        onAuthenticated(res.user, res.token);
      } else {
        const res = await client.voxLogin(identifier, password);
        setStoredToken(res.token);
        onAuthenticated(res.user, res.token);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’authentification.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 460 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <VoxLogo size={32} subtitle="YOUR VOICE. YOUR WORLD." />
          <button className="btn btn-icon btn-ghost" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            className={`btn ${mode === 'login' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            <LogIn size={15} /> Connexion
          </button>
          <button
            className={`btn ${mode === 'register' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            <UserPlus size={15} /> Créer un compte
          </button>
        </div>

        {mode === 'register' && usersCount === 0 && (
          <div
            className="glass-card"
            style={{
              padding: 11,
              marginBottom: 14,
              borderColor: 'rgba(32, 217, 255, 0.36)',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              fontSize: 12.5,
              color: '#A5A5B8',
            }}
          >
            <ShieldCheck size={17} color="#20D9FF" style={{ flexShrink: 0 }} />
            <span>
              Aucun compte par défaut n’existe. Ce premier compte disposera des droits
              d’administration VOX.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {mode === 'login' ? (
            <>
              <input
                className="select-input"
                placeholder="Identifiant (@pseudo) ou e-mail"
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
            </>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                <input
                  className="select-input"
                  placeholder="Nom affiché"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
                <input
                  className="select-input"
                  placeholder="Identifiant (ex: sofia_vox)"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  required
                />
              </div>
              <input
                className="select-input"
                type="email"
                placeholder="Adresse e-mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                className="select-input"
                type="password"
                placeholder="Mot de passe (6 caractères min.)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                <input
                  className="select-input"
                  placeholder="Pays"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                />
                <select
                  className="select-input"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                  <option value="ar">العربية</option>
                  <option value="es">Español</option>
                  <option value="de">Deutsch</option>
                </select>
              </div>
              <textarea
                className="select-input"
                rows={2}
                placeholder="Biographie courte (facultatif)"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </>
          )}

          {error && <div style={{ color: '#fb7185', fontSize: 12.5 }}>{error}</div>}

          <button className="btn btn-primary" type="submit" disabled={busy} style={{ marginTop: 4 }}>
            {busy ? 'Validation…' : mode === 'login' ? 'Se connecter à VOX' : 'Créer mon compte VOX'}
          </button>
        </form>
      </div>
    </div>
  );
};
