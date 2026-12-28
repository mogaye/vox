import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, KeyRound, LogIn, ShieldCheck, Sparkles, UserPlus, X } from 'lucide-react';
import type { VoxUser } from '../types/vox';
import { VOX_CATEGORIES } from '../types/vox';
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
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [regStep, setRegStep] = useState<1 | 2 | 3>(1);
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('France');
  const [language, setLanguage] = useState('fr');
  const [bio, setBio] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['Voix & Récits', 'Podcasts']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeErr, setShakeErr] = useState(false);

  const client = getVoxClient();

  const triggerShake = (msg: string) => {
    setError(msg);
    setShakeErr(true);
    setTimeout(() => setShakeErr(false), 320);
  };

  const toggleInterest = (cat: string) => {
    setSelectedInterests((prev) =>
      prev.includes(cat) ? prev.filter((x) => x !== cat) : [...prev, cat].slice(0, 5)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && regStep < 3) {
      if (regStep === 1) {
        const cleanHandle = handle.trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_.-]/g, '');
        if (!displayName.trim() || cleanHandle.length < 2 || !email.trim().includes('@') || password.length < 6) {
          triggerShake('Complétez nom, @pseudo (2 car. a-z/0-9 min.), e-mail valide et mot de passe (6 car. min.).');
          return;
        }
      }
      setRegStep((s) => (s + 1) as 1 | 2 | 3);
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        const finalBio =
          bio.trim() ||
          (selectedInterests.length > 0 ? `Centres d’intérêt : ${selectedInterests.join(' · ')}` : '');
        const res = await client.voxRegister({
          handle: handle.trim().replace(/^@/, '').toLowerCase(),
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          country: country.trim(),
          language,
          bio: finalBio,
        });
        setStoredToken(res.token);
        onAuthenticated(res.user, res.token);
      } else if (mode === 'login') {
        const res = await client.voxLogin(identifier, password);
        setStoredToken(res.token);
        onAuthenticated(res.user, res.token);
      }
    } catch (err) {
      triggerShake(err instanceof Error ? err.message : 'Erreur d’authentification');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal-panel ${shakeErr ? 'vox-shake' : ''}`}
        style={{ maxWidth: 480 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <VoxLogo size={32} subtitle="YOUR VOICE. YOUR WORLD." />
          <button className="btn btn-icon btn-ghost" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            <LogIn size={15} /> Seuil · Connexion
          </button>
          <button
            type="button"
            className={`btn ${mode === 'register' ? 'btn-primary' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('register');
              setRegStep(1);
              setError(null);
            }}
          >
            <UserPlus size={15} /> Marches · Inscription
          </button>
        </div>

        {mode === 'register' && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 5 }}>
              <span>Étape {regStep} / 3 — {regStep === 1 ? 'Identité' : regStep === 2 ? 'Profil & Origine' : 'Jardin (centres d’intérêt)'}</span>
              <span>{Math.round((regStep / 3) * 100)} %</span>
            </div>
            <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${(regStep / 3) * 100}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #852BFF, #20D9FF)',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
          </div>
        )}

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
              color: 'var(--text-secondary)',
            }}
          >
            <ShieldCheck size={17} color="#20D9FF" style={{ flexShrink: 0 }} />
            <span>
              Aucun compte par défaut n’existe. Ce premier compte disposera des droits
              d’administration VOX.
            </span>
          </div>
        )}

        {mode === 'forgot' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <KeyRound size={17} color="#20D9FF" /> Boussole · Récupération locale
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              VOX fonctionne sans serveur cloud centralisé ni envoi d’e-mail externe. Si vous êtes
              administrateur de cette instance locale, vous pouvez créer un second compte ou
              réinitialiser votre mot de passe depuis l’espace d’administration.
            </p>
            <button type="button" className="btn" onClick={() => setMode('login')}>
              <ArrowLeft size={14} /> Revenir à la connexion
            </button>
          </div>
        ) : (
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
            ) : regStep === 1 ? (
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
              </>
            ) : regStep === 2 ? (
              <>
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
                  rows={3}
                  placeholder="Biographie courte (facultatif)"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </>
            ) : (
              <div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={14} color="#20D9FF" /> Choisissez jusqu’à 5 thématiques VOX :
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                  {VOX_CATEGORIES.map((cat) => {
                    const active = selectedInterests.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        className={`btn ${active ? 'btn-primary' : ''}`}
                        style={{ padding: '5px 11px', fontSize: 12 }}
                        onClick={() => toggleInterest(cat)}
                      >
                        {active && <Check size={12} />} {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {error && <div style={{ color: '#fb7185', fontSize: 12.5 }}>{error}</div>}

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
              {mode === 'register' && regStep > 1 && (
                <button type="button" className="btn" onClick={() => setRegStep((s) => (s - 1) as 1 | 2 | 3)}>
                  <ArrowLeft size={14} /> Précédent
                </button>
              )}
              <button className="btn btn-primary" type="submit" disabled={busy} style={{ flex: 1 }}>
                {busy ? (
                  'Validation…'
                ) : mode === 'login' ? (
                  'Se connecter à VOX'
                ) : regStep < 3 ? (
                  <>
                    Étape suivante <ArrowRight size={14} />
                  </>
                ) : (
                  'Créer mon compte VOX'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
