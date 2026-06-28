import { useState, useEffect } from 'react';
import { detectRuntime, type Runtime } from '../services/platform';

export type FormFactor = 'mobile' | 'tablet' | 'desktop';

function detectFormFactor(): FormFactor {
  const width = window.innerWidth;
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function usePlatform() {
  const [runtime, setRuntime] = useState<Runtime>('web');
  const [formFactor, setFormFactor] = useState<FormFactor>('desktop');

  useEffect(() => {
    detectRuntime().then(setRuntime);
    setFormFactor(detectFormFactor());
    const handler = () => setFormFactor(detectFormFactor());
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  return {
    runtime,
    platform: runtime,
    isTauri: runtime === 'tauri',
    isWeb: runtime === 'web',
    formFactor,
    isMobile: formFactor === 'mobile',
    isTablet: formFactor === 'tablet',
    isDesktop: formFactor === 'desktop',
  };
}
