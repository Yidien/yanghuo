import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';

export type Platform = 'web' | 'android' | 'ios';
export type FormFactor = 'mobile' | 'tablet' | 'desktop';

function detectPlatform(): Platform {
  if (Capacitor.isNativePlatform()) {
    return Capacitor.getPlatform() as Platform;
  }
  return 'web';
}

function detectFormFactor(): FormFactor {
  const width = window.innerWidth;
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function usePlatform() {
  const [platform] = useState<Platform>(detectPlatform);
  const [formFactor, setFormFactor] = useState<FormFactor>(detectFormFactor);
  const [isNative] = useState(() => Capacitor.isNativePlatform());

  useEffect(() => {
    const updateFormFactor = () => setFormFactor(detectFormFactor());
    window.addEventListener('resize', updateFormFactor);
    return () => window.removeEventListener('resize', updateFormFactor);
  }, []);

  return {
    platform,
    formFactor,
    isNative,
    isMobile: formFactor === 'mobile',
    isTablet: formFactor === 'tablet',
    isDesktop: formFactor === 'desktop',
  };
}