import { useEffect, useState } from 'react';

const MOBILE_BREAKPOINT = 767;
const WIDE_PHONE_MAX_WIDTH = 1180;
const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT}px)`;

interface MobileState {
  isMobile: boolean;
  zoom: number;
}

function detectMobileState(): MobileState {
  if (typeof window === 'undefined') {
    return { isMobile: false, zoom: 1 };
  }

  const w = window.innerWidth;
  const h = window.innerHeight;

  if (w > 0 && w <= MOBILE_BREAKPOINT) {
    return { isMobile: true, zoom: 1 };
  }

  if (w === 0 && typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_QUERY).matches) {
    return { isMobile: true, zoom: 1 };
  }

  // Detect real phones rendering a wide layout viewport (e.g. Chrome "Version pour ordinateur")
  if (w > MOBILE_BREAKPOINT && w <= WIDE_PHONE_MAX_WIDTH) {
    const nav = window.navigator as Navigator & { userAgentData?: { mobile?: boolean } };
    const ua = nav.userAgent || '';
    const isMobileUA =
      /Android|iPhone|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua) ||
      Boolean(nav.userAgentData?.mobile);
    const hasCoarsePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const screenMin = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
    const isSmallPhysicalScreen = screenMin > 0 && screenMin <= 560;
    const isTallPortrait = h > 0 && h >= w * 1.45;

    const isWidePhone =
      (isMobileUA && (isSmallPhysicalScreen || isTallPortrait)) ||
      (hasCoarsePointer && (isSmallPhysicalScreen || isTallPortrait));

    if (isWidePhone) {
      const targetWidth = 440;
      const zoom = Math.min(2.05, Math.max(1.15, Number((w / targetWidth).toFixed(3))));
      return { isMobile: true, zoom };
    }
  }

  return { isMobile: false, zoom: 1 };
}

function syncMobileDom(state: MobileState): void {
  if (typeof document === 'undefined') return;
  const body = document.body;
  const root = document.documentElement;
  const wideFix = state.isMobile && state.zoom > 1.01;

  if (body) {
    body.classList.toggle('vox-is-mobile', state.isMobile);
    body.classList.toggle('vox-phone-wide-fix', wideFix);
  }
  if (root) {
    root.classList.toggle('vox-is-mobile', state.isMobile);
    if (wideFix) {
      root.style.zoom = String(state.zoom);
      root.style.setProperty('--vox-mobile-zoom', String(state.zoom));
    } else {
      root.style.zoom = '';
      root.style.removeProperty('--vox-mobile-zoom');
    }
  }
}

export function useIsMobile(): boolean {
  const [state, setState] = useState<MobileState>(() => {
    const next = detectMobileState();
    syncMobileDom(next);
    return next;
  });

  useEffect(() => {
    const update = () => {
      const next = detectMobileState();
      syncMobileDom(next);
      setState((prev) =>
        prev.isMobile === next.isMobile && prev.zoom === next.zoom ? prev : next,
      );
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);

    const mq = typeof window.matchMedia === 'function' ? window.matchMedia(MOBILE_QUERY) : null;
    if (mq) {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', update);
      } else {
        mq.addListener(update);
      }
    }

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') {
          mq.removeEventListener('change', update);
        } else {
          mq.removeListener(update);
        }
      }
    };
  }, []);

  return state.isMobile;
}

