import React from 'react';
import { getVoxClient } from '../api/client';

interface VoxRichTextProps {
  text: string;
  onOpenTag: (tag: string) => void;
  onOpenHandle: (handle: string) => void;
  onOpenInternalRoute?: (path: string) => void;
}

// Tokenise #hashtags, @mentions et URLs sans dangereux HTML injecté
const TOKEN_RE = /(https?:\/\/[^\s<>"']+|#[\p{L}\p{N}_-]{2,40}|@[a-zA-Z0-9_.-]{2,32})/gu;

export const VoxRichText: React.FC<VoxRichTextProps> = ({
  text,
  onOpenTag,
  onOpenHandle,
  onOpenInternalRoute,
}) => {
  if (!text) return null;

  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(TOKEN_RE.source, 'gu');

  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    const key = `${match.index}-${token}`;

    if (token.startsWith('#')) {
      const cleanTag = token.slice(1).toLowerCase();
      parts.push(
        <button
          key={key}
          type="button"
          className="vox-inline-link"
          onClick={(e) => {
            e.stopPropagation();
            onOpenTag(cleanTag);
          }}
        >
          {token}
        </button>
      );
    } else if (token.startsWith('@')) {
      const cleanHandle = token.slice(1).toLowerCase();
      parts.push(
        <button
          key={key}
          type="button"
          className="vox-inline-link"
          onClick={(e) => {
            e.stopPropagation();
            onOpenHandle(cleanHandle);
          }}
        >
          {token}
        </button>
      );
    } else {
      parts.push(
        <a
          key={key}
          href={token}
          className="vox-inline-link"
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            e.stopPropagation();
            try {
              const u = new URL(token);
              if (
                onOpenInternalRoute &&
                (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.origin === window.location.origin) &&
                (u.pathname.startsWith('/p/') || u.pathname.startsWith('/u/') || u.pathname.startsWith('/tag/'))
              ) {
                e.preventDefault();
                onOpenInternalRoute(u.pathname);
                return;
              }
            } catch {
              // ignore
            }
            if (window.aetherAPI?.voxOpenExternalUrl) {
              e.preventDefault();
              getVoxClient().voxOpenExternalUrl(token);
            }
          }}
        >
          {token}
        </a>
      );
    }
    lastIdx = re.lastIndex;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }

  return <>{parts}</>;
};
