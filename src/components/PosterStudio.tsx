import React, { useEffect, useRef, useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';

interface PosterTemplate {
  id: string;
  name: string;
  tag: string;
  bg1: string;
  bg2: string;
  accent: string;
  textColor: string;
}

export const POSTER_TEMPLATES: PosterTemplate[] = [
  {
    id: 'event_night',
    name: 'Événement Nuit',
    tag: 'ÉVÉNEMENT',
    bg1: '#05050A',
    bg2: '#852BFF',
    accent: '#20D9FF',
    textColor: '#FFFFFF',
  },
  {
    id: 'conference_cobalt',
    name: 'Conférence & Débat',
    tag: 'CONFÉRENCE',
    bg1: '#0B1228',
    bg2: '#315BFF',
    accent: '#B44AFF',
    textColor: '#FFFFFF',
  },
  {
    id: 'podcast_poster',
    name: 'Affiche Podcast',
    tag: 'NOUVEL ÉPISODE',
    bg1: '#12121D',
    bg2: '#1F1042',
    accent: '#20D9FF',
    textColor: '#FFFFFF',
  },
  {
    id: 'motivation_gold',
    name: 'Citation & Idées',
    tag: 'CITATION',
    bg1: '#1A1308',
    bg2: '#92400E',
    accent: '#FBBF24',
    textColor: '#FFFBEB',
  },
  {
    id: 'editorial_light',
    name: 'Galerie Éditoriale',
    tag: 'EXPOSITION',
    bg1: '#F8FAFC',
    bg2: '#E2E8F0',
    accent: '#315BFF',
    textColor: '#0F172A',
  },
  {
    id: 'aurora_community',
    name: 'Annonce Communauté',
    tag: 'COMMUNAUTÉ VOX',
    bg1: '#042F2E',
    bg2: '#0F766E',
    accent: '#5EEAD4',
    textColor: '#FFFFFF',
  },
];

interface PosterStudioProps {
  onConfirm: (dataUrl: string, templateId: string, headline: string) => void;
  onCancel: () => void;
}

export const PosterStudio: React.FC<PosterStudioProps> = ({ onConfirm, onCancel }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [template, setTemplate] = useState<PosterTemplate>(POSTER_TEMPLATES[0]);
  const [badge, setBadge] = useState(POSTER_TEMPLATES[0].tag);
  const [headline, setHeadline] = useState('Votre voix façonne le monde');
  const [subtitle, setSubtitle] = useState('Rencontre créative · En direct sur VOX');
  const [footer, setFooter] = useState('Samedi 20h · Ouvert à la communauté');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 900;
    const h = 1200;
    canvas.width = w;
    canvas.height = h;

    // Fond dégradé
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, template.bg1);
    grad.addColorStop(1, template.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Formes géométriques d'affiche
    const orb1 = ctx.createRadialGradient(w * 0.82, h * 0.18, 20, w * 0.82, h * 0.18, 340);
    orb1.addColorStop(0, `${template.accent}66`);
    orb1.addColorStop(1, `${template.accent}00`);
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, w, h);

    const orb2 = ctx.createRadialGradient(w * 0.18, h * 0.82, 20, w * 0.18, h * 0.82, 380);
    orb2.addColorStop(0, `${template.accent}44`);
    orb2.addColorStop(1, `${template.accent}00`);
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, w, h);

    // Cadre éditorial fin
    ctx.strokeStyle = `${template.accent}55`;
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, w - 96, h - 96);

    // Badge supérieur
    ctx.fillStyle = template.accent;
    ctx.font = '700 24px "Segoe UI", sans-serif';
    ctx.fillText(badge.toUpperCase(), 92, 148);

    // Onde sonore décorative
    ctx.strokeStyle = template.accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let x = 92; x <= w - 92; x += 14) {
      const amp = Math.sin((x - 92) * 0.025) * 18 + Math.cos((x - 92) * 0.06) * 8;
      if (x === 92) ctx.moveTo(x, 220 + amp);
      else ctx.lineTo(x, 220 + amp);
    }
    ctx.stroke();

    // Titre principal (retour à la ligne automatique)
    ctx.fillStyle = template.textColor;
    ctx.font = '800 72px "Segoe UI", sans-serif';
    const words = headline.trim().split(/\s+/);
    const lines: string[] = [];
    let currentLine = '';
    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(test).width > w - 184) {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    let y = 410;
    for (const line of lines.slice(0, 5)) {
      ctx.fillText(line, 92, y);
      y += 90;
    }

    // Sous-titre
    ctx.fillStyle = `${template.textColor}CC`;
    ctx.font = '500 34px "Segoe UI", sans-serif';
    ctx.fillText(subtitle.slice(0, 68), 92, Math.max(y + 40, 760));

    // Pied de page affiche
    ctx.fillStyle = template.accent;
    ctx.fillRect(92, h - 190, 120, 6);
    ctx.fillStyle = `${template.textColor}BB`;
    ctx.font = '600 26px "Segoe UI", sans-serif';
    ctx.fillText(footer.slice(0, 64), 92, h - 130);

    // Signature discrète VOX
    ctx.font = '700 22px "Segoe UI", sans-serif';
    ctx.fillStyle = template.accent;
    ctx.fillText('VOX', w - 146, h - 130);
  }, [template, badge, headline, subtitle, footer]);

  const handleConfirm = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    onConfirm(dataUrl, template.id, headline);
  };

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className="modal-panel"
        style={{ maxWidth: 880 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 17 }}>
            <Sparkles size={18} color="#20D9FF" /> Studio d’Affiches & Posters VOX
          </div>
          <button className="btn btn-icon btn-ghost" onClick={onCancel}>
            <X size={17} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: 20, alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12, color: '#A5A5B8' }}>Modèle visuel</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {POSTER_TEMPLATES.map((tpl) => {
                const active = tpl.id === template.id;
                return (
                  <button
                    key={tpl.id}
                    className="glass-card"
                    onClick={() => {
                      setTemplate(tpl);
                      setBadge(tpl.tag);
                    }}
                    style={{
                      padding: '9px 11px',
                      textAlign: 'left',
                      borderColor: active ? '#20D9FF' : undefined,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 6,
                        background: `linear-gradient(135deg, ${tpl.bg1}, ${tpl.bg2})`,
                        border: `1px solid ${tpl.accent}`,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>{tpl.name}</span>
                  </button>
                );
              })}
            </div>

            <label style={{ fontSize: 12, color: '#A5A5B8' }}>
              Étiquette / Catégorie
              <input
                className="select-input"
                style={{ width: '100%', marginTop: 4 }}
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
              />
            </label>

            <label style={{ fontSize: 12, color: '#A5A5B8' }}>
              Titre principal du poster
              <textarea
                className="select-input"
                rows={2}
                style={{ width: '100%', marginTop: 4 }}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
              />
            </label>

            <label style={{ fontSize: 12, color: '#A5A5B8' }}>
              Sous-titre / Description
              <input
                className="select-input"
                style={{ width: '100%', marginTop: 4 }}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
            </label>

            <label style={{ fontSize: 12, color: '#A5A5B8' }}>
              Date, lieu ou mention
              <input
                className="select-input"
                style={{ width: '100%', marginTop: 4 }}
                value={footer}
                onChange={(e) => setFooter(e.target.value)}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button className="btn" onClick={onCancel}>
                Annuler
              </button>
              <button className="btn btn-primary" onClick={handleConfirm}>
                <Check size={15} /> Utiliser cette affiche
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: 12, color: '#A5A5B8' }}>Prévisualisation haute résolution (3:4)</div>
            <canvas
              ref={canvasRef}
              style={{
                width: '100%',
                maxWidth: 320,
                aspectRatio: '3 / 4',
                borderRadius: 16,
                border: '1px solid rgba(255,255,255,0.16)',
                boxShadow: '0 18px 44px rgba(0,0,0,0.6)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
