import React from 'react';
import { getVoxMediaUrl } from '../utils/format';

export const VoxLogo: React.FC<{ size?: number; showText?: boolean; subtitle?: string }> = ({
  size = 34,
  showText = true,
  subtitle = 'YOUR VOICE. YOUR WORLD.',
}) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Logo VOX">
      <defs>
        <linearGradient id="voxLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#852BFF" />
          <stop offset="50%" stopColor="#315BFF" />
          <stop offset="100%" stopColor="#20D9FF" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#12121D" stroke="url(#voxLogoGrad)" strokeWidth="2.5" />
      <path
        d="M15 21 L26 44 L32 30 L38 44 L49 21"
        fill="none"
        stroke="url(#voxLogoGrad)"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="15" r="2.8" fill="#20D9FF" />
    </svg>
    {showText && (
      <div>
        <div
          style={{
            fontWeight: 800,
            fontSize: 17,
            letterSpacing: '0.06em',
            background: 'linear-gradient(90deg, #FFFFFF 20%, #B44AFF 65%, #20D9FF 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1.05,
          }}
        >
          VOX
        </div>
        {subtitle && (
          <div style={{ fontSize: 9.5, letterSpacing: '0.12em', color: '#A5A5B8', marginTop: 2 }}>
            {subtitle}
          </div>
        )}
      </div>
    )}
  </div>
);

export const VoxAvatar: React.FC<{
  name: string;
  avatarPath?: string | null;
  size?: number;
}> = ({ name, avatarPath, size = 40 }) => {
  const url = getVoxMediaUrl(avatarPath);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'V';

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        background: 'linear-gradient(135deg, #852BFF, #315BFF 55%, #20D9FF)',
        border: '1px solid rgba(255,255,255,0.18)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: Math.max(11, Math.round(size * 0.36)),
        color: '#FFFFFF',
        flexShrink: 0,
      }}
    >
      {url ? (
        <img src={url} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        initials
      )}
    </div>
  );
};

export const VoxWelcomeIllustration: React.FC<{ width?: number }> = ({ width = 280 }) => (
  <svg width={width} height={Math.round(width * 0.56)} viewBox="0 0 360 200" aria-hidden="true">
    <defs>
      <linearGradient id="wGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#852BFF" />
        <stop offset="55%" stopColor="#315BFF" />
        <stop offset="100%" stopColor="#20D9FF" />
      </linearGradient>
    </defs>
    <rect x="20" y="20" width="320" height="160" rx="24" fill="#12121D" stroke="rgba(255,255,255,0.1)" />
    <circle cx="95" cy="95" r="46" fill="#852BFF" fillOpacity="0.16" />
    <circle cx="265" cy="108" r="52" fill="#20D9FF" fillOpacity="0.13" />
    <rect x="46" y="48" width="120" height="92" rx="14" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.14)" />
    <circle cx="72" cy="74" r="12" fill="url(#wGrad)" />
    <rect x="92" y="66" width="54" height="7" rx="3.5" fill="#FFFFFF" fillOpacity="0.85" />
    <rect x="92" y="79" width="36" height="5" rx="2.5" fill="#A5A5B8" fillOpacity="0.6" />
    <rect x="58" y="98" width="96" height="26" rx="8" fill="url(#wGrad)" fillOpacity="0.22" />
    <path d="M68 111 L78 111 M84 105 L84 117 M92 102 L92 120 M100 107 L100 115 M108 103 L108 119 M116 109 L116 113 M124 106 L124 116" stroke="#20D9FF" strokeWidth="3" strokeLinecap="round" />
    <rect x="184" y="40" width="130" height="114" rx="16" fill="rgba(180,74,255,0.1)" stroke="url(#wGrad)" strokeWidth="1.5" />
    <circle cx="249" cy="84" r="22" fill="url(#wGrad)" fillOpacity="0.35" stroke="#20D9FF" strokeWidth="1.5" />
    <path d="M244 76 L259 84 L244 92 Z" fill="#FFFFFF" />
    <rect x="206" y="120" width="86" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.78" />
    <rect x="220" y="134" width="58" height="6" rx="3" fill="#A5A5B8" fillOpacity="0.55" />
  </svg>
);

export const VoxEmptyIllustration: React.FC<{ label?: string }> = ({ label }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
    <svg width="140" height="96" viewBox="0 0 140 96" aria-hidden="true">
      <defs>
        <linearGradient id="empG" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#852BFF" />
          <stop offset="100%" stopColor="#20D9FF" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="48" r="38" fill="url(#empG)" fillOpacity="0.12" stroke="url(#empG)" strokeOpacity="0.4" strokeDasharray="5 4" />
      <path d="M48 48 Q59 30 70 48 T92 48" fill="none" stroke="#20D9FF" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="70" cy="48" r="5" fill="#B44AFF" />
    </svg>
    {label && <div style={{ fontSize: 13.5, color: '#A5A5B8' }}>{label}</div>}
  </div>
);

export const VoxErrorIllustration: React.FC = () => (
  <svg width="96" height="72" viewBox="0 0 96 72" aria-hidden="true">
    <circle cx="48" cy="36" r="28" fill="rgba(244,63,94,0.14)" stroke="#fb7185" strokeWidth="2" />
    <path d="M48 23 L48 39" stroke="#fb7185" strokeWidth="4" strokeLinecap="round" />
    <circle cx="48" cy="48" r="2.8" fill="#fb7185" />
  </svg>
);

export const VoxLoadingScreen: React.FC = () => (
  <div
    style={{
      position: 'fixed',
      inset: 0,
      background: '#05050A',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      zIndex: 120,
    }}
  >
    <VoxLogo size={54} subtitle="YOUR VOICE. YOUR WORLD." />
    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
      <span className="eq-bars">
        <span />
        <span />
        <span />
      </span>
      <span style={{ fontSize: 12.5, color: '#A5A5B8' }}>Chargement de VOX…</span>
    </div>
  </div>
);

export interface AudioCoverTemplate {
  id: string;
  name: string;
  gradient: string;
  accent: string;
}

export const AUDIO_COVER_TEMPLATES: AudioCoverTemplate[] = [
  { id: 'vox_pulse', name: 'Onde VOX', gradient: 'linear-gradient(135deg, #852BFF, #315BFF, #20D9FF)', accent: '#FFFFFF' },
  { id: 'midnight_cobalt', name: 'Nuit Cobalt', gradient: 'linear-gradient(135deg, #05050A, #315BFF, #20D9FF)', accent: '#20D9FF' },
  { id: 'violet_aura', name: 'Aura Violette', gradient: 'linear-gradient(135deg, #12121D, #852BFF, #B44AFF)', accent: '#F0ABFC' },
  { id: 'emerald_voice', name: 'Voix Émeraude', gradient: 'linear-gradient(135deg, #064e3b, #10b981, #20D9FF)', accent: '#A7F3D0' },
  { id: 'amber_story', name: 'Récit Ambré', gradient: 'linear-gradient(135deg, #451a03, #d97706, #852BFF)', accent: '#FDE68A' },
];
