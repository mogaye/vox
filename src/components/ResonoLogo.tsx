import React, { useId, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';

export type ResonoVariant = 'color' | 'light' | 'dark' | 'mono-light' | 'mono-dark';

interface ResonoMonogramProps {
  size?: number;
  variant?: ResonoVariant;
  withContainer?: boolean;
  className?: string;
}

/**
 * Monogramme géométrique RESONO :
 * La lettre R est construite autour d'une chambre acoustique circulaire dont
 * deux arcs de résonance concentriques propagent le son vers la droite.
 */
export const ResonoMonogram: React.FC<ResonoMonogramProps> = ({
  size = 40,
  variant = 'color',
  withContainer = true,
  className,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradMain = `rsGrad_${uid}`;
  const gradGlow = `rsGlow_${uid}`;
  const gradBg = `rsBg_${uid}`;

  const isMonoLight = variant === 'mono-light';
  const isMonoDark = variant === 'mono-dark';
  const isLightSurface = variant === 'light';

  const strokePrimary = isMonoLight
    ? '#FFFFFF'
    : isMonoDark
      ? '#0A0D18'
      : `url(#${gradMain})`;

  const strokeWave = isMonoLight
    ? '#FFFFFF'
    : isMonoDark
      ? '#0A0D18'
      : isLightSurface
        ? '#2B6FFF'
        : '#1CE2FF';

  const dotFill = isMonoLight
    ? '#FFFFFF'
    : isMonoDark
      ? '#0A0D18'
      : isLightSurface
        ? '#4B3BFF'
        : '#1CE2FF';

  const containerFill = isMonoLight
    ? 'rgba(255,255,255,0.08)'
    : isMonoDark
      ? 'rgba(10,13,24,0.06)'
      : isLightSurface
        ? '#F4F6FD'
        : `url(#${gradBg})`;

  const containerStroke = isMonoLight
    ? 'rgba(255,255,255,0.32)'
    : isMonoDark
      ? 'rgba(10,13,24,0.18)'
      : isLightSurface
        ? 'rgba(10,13,24,0.08)'
        : 'rgba(255,255,255,0.14)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="Monogramme RESONO"
    >
      <defs>
        <linearGradient id={gradMain} x1="12" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isLightSurface ? '#3B28FF' : '#7A5CFF'} />
          <stop offset="48%" stopColor={isLightSurface ? '#2563EB' : '#2B6FFF'} />
          <stop offset="100%" stopColor={isLightSurface ? '#06B6D4' : '#1CE2FF'} />
        </linearGradient>
        <radialGradient id={gradGlow} cx="68%" cy="34%" r="60%">
          <stop offset="0%" stopColor="#1CE2FF" stopOpacity="0.32" />
          <stop offset="55%" stopColor="#4B3BFF" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#06070D" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gradBg} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#121628" />
          <stop offset="100%" stopColor="#060811" />
        </linearGradient>
      </defs>

      {withContainer && (
        <>
          <rect x="2" y="2" width="60" height="60" rx="18" fill={containerFill} stroke={containerStroke} strokeWidth="1.25" />
          {!isMonoLight && !isMonoDark && !isLightSurface && (
            <rect x="2" y="2" width="60" height="60" rx="18" fill={`url(#${gradGlow})`} />
          )}
        </>
      )}

      {/* Construction géométrique du R + onde de résonance */}
      {/* Pilier vertical & arche acoustique du R */}
      <path
        d="M19 48V18.5C19 16.567 20.567 15 22.5 15H31.5C38.68 15 44 19.75 44 26.25C44 32.3 39.2 36.8 32.4 37.35L24.5 37.9"
        stroke={strokePrimary}
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Jambe diagonale fluide évoquant un vecteur audio en propagation */}
      <path
        d="M29.5 37.6L43.5 48.5"
        stroke={strokePrimary}
        strokeWidth="5.2"
        strokeLinecap="round"
      />

      {/* Arcs de résonance vocale concentriques (propagation du son) */}
      <path
        d="M47.8 20.6C50.7 23.1 50.7 29.4 47.8 31.9"
        stroke={strokeWave}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity={isMonoLight || isMonoDark ? 0.72 : 0.92}
      />
      <path
        d="M52.3 17.1C56.4 21.1 56.4 31.4 52.3 35.4"
        stroke={strokeWave}
        strokeWidth="2"
        strokeLinecap="round"
        opacity={isMonoLight || isMonoDark ? 0.42 : 0.56}
      />

      {/* Noyau acoustique (point de fréquence central) */}
      <circle cx="31.2" cy="26.2" r="3.1" fill={dotFill} />
    </svg>
  );
};

interface ResonoLogoProps {
  size?: number;
  variant?: ResonoVariant;
  orientation?: 'horizontal' | 'stacked';
  showText?: boolean;
  withContainer?: boolean;
  subtitle?: string;
}

export const ResonoLogo: React.FC<ResonoLogoProps> = ({
  size = 36,
  variant = 'color',
  orientation = 'horizontal',
  showText = true,
  withContainer = true,
  subtitle,
}) => {
  const isLightSurface = variant === 'light' || variant === 'mono-dark';
  const wordColor =
    variant === 'mono-light'
      ? '#FFFFFF'
      : variant === 'mono-dark'
        ? '#0A0D18'
        : isLightSurface
          ? '#0A0D18'
          : '#FFFFFF';

  const subColor = isLightSurface ? '#5B6275' : '#9AA3BC';
  const fontSize = Math.max(13, Math.round(size * 0.46));

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: orientation === 'stacked' ? 'column' : 'row',
        alignItems: 'center',
        gap: orientation === 'stacked' ? Math.max(8, Math.round(size * 0.22)) : Math.max(8, Math.round(size * 0.28)),
        textAlign: orientation === 'stacked' ? 'center' : 'left',
      }}
    >
      <ResonoMonogram size={size} variant={variant} withContainer={withContainer} />
      {showText && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <span
            style={{
              fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif",
              fontWeight: 700,
              fontSize,
              letterSpacing: '0.2em',
              color: wordColor,
              display: 'inline-flex',
              alignItems: 'center',
              textTransform: 'uppercase',
              paddingLeft: '0.1em',
            }}
          >
            RES
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
            >
              O
              {variant !== 'mono-light' && variant !== 'mono-dark' && (
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    width: Math.max(3, Math.round(fontSize * 0.2)),
                    height: Math.max(3, Math.round(fontSize * 0.2)),
                    borderRadius: '50%',
                    background: isLightSurface ? '#2B6FFF' : '#1CE2FF',
                    transform: 'translateX(-0.08em)',
                  }}
                />
              )}
            </span>
            NO
          </span>
          {subtitle && (
            <span
              style={{
                fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
                fontSize: Math.max(8.5, Math.round(fontSize * 0.42)),
                fontWeight: 500,
                letterSpacing: '0.22em',
                color: subColor,
                marginTop: 5,
                textTransform: 'uppercase',
              }}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

const PALETTE = [
  { name: 'Obsidian Void', hex: '#06070D', role: 'Fond sombre principal' },
  { name: 'Midnight Studio', hex: '#121628', role: 'Surfaces & conteneurs' },
  { name: 'Resonance Indigo', hex: '#4B3BFF', role: 'Couleur signature' },
  { name: 'Cobalt Pulse', hex: '#2B6FFF', role: 'Transition & actions' },
  { name: 'Acoustic Cyan', hex: '#1CE2FF', role: 'Onde & accent lumineux' },
  { name: 'Optical White', hex: '#F4F6FD', role: 'Fond clair premium' },
];

const DELIVERABLES = [
  { id: 'dark', title: 'Logo principal — Fond sombre', file: '/resono-logo-dark.svg', bg: '#06070D', dark: true },
  { id: 'light', title: 'Version — Fond clair', file: '/resono-logo-light.svg', bg: '#F4F6FD', dark: false },
  { id: 'monogram', title: 'Monogramme R', file: '/resono-icon.svg', bg: '#0D1020', dark: true },
  { id: 'appicon', title: 'Icône d’application mobile', file: '/resono-app-icon.svg', bg: '#101426', dark: true },
  { id: 'mono', title: 'Version monochrome', file: '/resono-monogram-mono.svg', bg: '#FFFFFF', dark: false },
] as const;

export const ResonoBrandKitModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const copyHex = (hex: string) => {
    navigator.clipboard?.writeText(hex).catch(() => {});
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex((c) => (c === hex ? null : c)), 1600);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Identité visuelle RESONO"
      onClick={onClose}
    >
      <div
        className="resono-brand-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="resono-brand-modal-head">
          <div>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>
              Identité visuelle RESONO
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Système de logo, monogramme acoustique, icône mobile et palette officielle.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={onClose}
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="resono-brand-grid">
          {DELIVERABLES.map((item) => (
            <div key={item.id} className="resono-brand-card">
              <div
                className="resono-brand-preview"
                style={{ background: item.bg }}
              >
                {item.id === 'dark' && <ResonoLogo size={42} variant="color" subtitle="Sound propagates" />}
                {item.id === 'light' && <ResonoLogo size={42} variant="light" subtitle="Sound propagates" />}
                {item.id === 'monogram' && <ResonoMonogram size={68} variant="color" withContainer={false} />}
                {item.id === 'appicon' && <ResonoMonogram size={76} variant="color" withContainer />}
                {item.id === 'mono' && <ResonoLogo size={40} variant="mono-dark" withContainer={false} />}
              </div>
              <div className="resono-brand-card-foot">
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{item.title}</span>
                <a
                  href={item.file}
                  download
                  className="btn btn-ghost"
                  style={{ fontSize: 11.5, padding: '5px 10px', gap: 5, textDecoration: 'none' }}
                >
                  <Download size={13} /> SVG
                </a>
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10 }}>
            Palette chromatique & typographie (Outfit / Plus Jakarta Sans)
          </div>
          <div className="resono-swatch-grid">
            {PALETTE.map((c) => (
              <button
                key={c.hex}
                type="button"
                className="resono-swatch-card"
                onClick={() => copyHex(c.hex)}
                title={`Copier ${c.hex}`}
              >
                <span className="resono-swatch-color" style={{ background: c.hex }} />
                <div style={{ minWidth: 0, textAlign: 'left' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                    {c.hex}
                    {copiedHex === c.hex ? <Check size={11} color="#10b981" /> : <Copy size={11} opacity={0.5} />}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {c.name}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
