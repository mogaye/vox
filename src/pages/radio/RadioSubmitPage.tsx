import React, { useState } from 'react';
import { CheckCircle2, PlusCircle, Radio } from 'lucide-react';
import {
  RADIO_CATEGORIES,
  RADIO_CONTINENTS,
  type RadioCategory,
  type RadioContinent,
} from '../../types/radio';
import type { VoxUser } from '../../types/vox';
import { radioClient } from '../../api/radioClient';

interface RadioSubmitPageProps {
  currentUser: VoxUser | null;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

export const RadioSubmitPage: React.FC<RadioSubmitPageProps> = ({
  currentUser,
  onOpenAuth,
  onToast,
}) => {
  const [name, setName] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [continent, setContinent] = useState<RadioContinent>('Afrique');
  const [language, setLanguage] = useState('');
  const [category, setCategory] = useState<RadioCategory>('Actualités');
  const [genre, setGenre] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!currentUser) {
    return (
      <div className="resono-radio-page">
        <div className="glass-card resono-radio-empty">
          <PlusCircle size={34} color="#20D9FF" />
          <h2>Proposer une nouvelle radio</h2>
          <p>
            Connectez-vous pour soumettre une station au catalogue mondial RESONO RADIO. Chaque
            proposition est vérifiée par l’administration avant publication.
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenAuth}>
            Connexion / Créer un compte
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="resono-radio-page">
      <div className="resono-radio-section-head">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Radio size={20} color="#20D9FF" /> Proposer une radio
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            Votre proposition sera examinée et validée par l’équipe d’administration avant publication.
          </p>
        </div>
      </div>

      {submitted ? (
        <div className="glass-card resono-radio-empty">
          <CheckCircle2 size={38} color="#34d399" />
          <h3>Proposition envoyée !</h3>
          <p>Merci pour votre contribution. Elle apparaît désormais dans la file de validation administrateur.</p>
          <button type="button" className="btn btn-primary" onClick={() => setSubmitted(false)}>
            Proposer une autre radio
          </button>
        </div>
      ) : (
        <form
          className="glass-card resono-radio-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setSubmitting(true);
            try {
              await radioClient.submitStation({
                name,
                country,
                city,
                continent,
                language,
                category,
                genre,
                streamUrl,
                logoUrl: logoUrl || null,
                websiteUrl: websiteUrl || null,
                description,
              });
              setSubmitted(true);
              setName('');
              setCountry('');
              setCity('');
              setLanguage('');
              setGenre('');
              setStreamUrl('');
              setLogoUrl('');
              setWebsiteUrl('');
              setDescription('');
              onToast('Proposition enregistrée pour validation admin.');
            } catch (err) {
              onToast(err instanceof Error ? err.message : 'Erreur lors de l’envoi');
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <div className="resono-radio-form-grid">
            <label>
              <span>Nom de la radio *</span>
              <input className="select-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom officiel de la station" />
            </label>
            <label>
              <span>Pays *</span>
              <input className="select-input" required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Ex: Sénégal, France, Maroc…" />
            </label>
            <label>
              <span>Ville</span>
              <input className="select-input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex: Dakar, Paris…" />
            </label>
            <label>
              <span>Continent *</span>
              <select className="select-input" value={continent} onChange={(e) => setContinent(e.target.value as RadioContinent)}>
                {RADIO_CONTINENTS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Langue</span>
              <input className="select-input" value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="Ex: Français, Anglais, Wolof…" />
            </label>
            <label>
              <span>Catégorie *</span>
              <select className="select-input" value={category} onChange={(e) => setCategory(e.target.value as RadioCategory)}>
                {RADIO_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Genre musical</span>
              <input className="select-input" value={genre} onChange={(e) => setGenre(e.target.value)} placeholder="Ex: Afrobeat, Jazz, Information…" />
            </label>
            <label>
              <span>URL du flux audio direct *</span>
              <input className="select-input" required type="url" value={streamUrl} onChange={(e) => setStreamUrl(e.target.value)} placeholder="https://… (MP3, AAC ou HLS .m3u8)" />
            </label>
            <label>
              <span>Logo / Image (URL)</span>
              <input className="select-input" type="url" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://…" />
            </label>
            <label>
              <span>Site officiel (URL)</span>
              <input className="select-input" type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://…" />
            </label>
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span>Description</span>
            <textarea
              className="select-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Présentation de la station, programmes phares…"
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <PlusCircle size={15} /> {submitting ? 'Envoi…' : 'Envoyer pour validation'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
