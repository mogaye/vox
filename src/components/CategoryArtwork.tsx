import React from 'react';
import {
  BookOpen,
  GraduationCap,
  HelpCircle,
  Mic,
  Music,
  Radio,
  Waves,
} from 'lucide-react';
import type { AudioCategory } from '../types/audio';
import { getArtworkUrl } from '../utils/format';

interface CategoryArtworkProps {
  category: AudioCategory;
  artworkPath: string | null;
  size?: number;
  radius?: number;
  isPlaying?: boolean;
  isCurrent?: boolean;
}

const CAT_GRADIENTS: Record<AudioCategory, { bg: string; iconColor: string }> = {
  music: {
    bg: 'linear-gradient(135deg, rgba(139,92,246,0.45), rgba(59,130,246,0.3))',
    iconColor: '#ddd6fe',
  },
  voice: {
    bg: 'linear-gradient(135deg, rgba(6,182,212,0.42), rgba(14,116,144,0.34))',
    iconColor: '#a5f3fc',
  },
  podcast: {
    bg: 'linear-gradient(135deg, rgba(59,130,246,0.45), rgba(37,99,235,0.32))',
    iconColor: '#bfdbfe',
  },
  learning: {
    bg: 'linear-gradient(135deg, rgba(16,185,129,0.42), rgba(5,150,105,0.3))',
    iconColor: '#a7f3d0',
  },
  books: {
    bg: 'linear-gradient(135deg, rgba(245,158,11,0.42), rgba(180,83,9,0.32))',
    iconColor: '#fde68a',
  },
  sfx: {
    bg: 'linear-gradient(135deg, rgba(236,72,153,0.42), rgba(190,24,93,0.3))',
    iconColor: '#fbcfe8',
  },
  unclassified: {
    bg: 'linear-gradient(135deg, rgba(100,116,139,0.38), rgba(51,65,85,0.34))',
    iconColor: '#cbd5e1',
  },
};

export function renderCategoryIcon(category: AudioCategory, size: number, color?: string) {
  switch (category) {
    case 'music':
      return <Music size={size} color={color} />;
    case 'voice':
      return <Mic size={size} color={color} />;
    case 'podcast':
      return <Radio size={size} color={color} />;
    case 'learning':
      return <GraduationCap size={size} color={color} />;
    case 'books':
      return <BookOpen size={size} color={color} />;
    case 'sfx':
      return <Waves size={size} color={color} />;
    default:
      return <HelpCircle size={size} color={color} />;
  }
}

export const CategoryArtwork: React.FC<CategoryArtworkProps> = ({
  category,
  artworkPath,
  size = 42,
  radius = 10,
  isPlaying = false,
  isCurrent = false,
}) => {
  const url = getArtworkUrl(artworkPath);
  const styleCfg = CAT_GRADIENTS[category];

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: 'hidden',
        background: styleCfg.bg,
        border: isCurrent
          ? '1px solid rgba(34, 211, 238, 0.55)'
          : '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: isCurrent ? '0 0 16px rgba(34, 211, 238, 0.28)' : 'inset 0 1px 0 rgba(255,255,255,0.14)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        flexShrink: 0,
      }}
    >
      {url ? (
        <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        renderCategoryIcon(category, Math.round(size * 0.44), styleCfg.iconColor)
      )}

      {isCurrent && isPlaying && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(5, 8, 16, 0.52)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div className="eq-bars" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      )}
    </div>
  );
};
