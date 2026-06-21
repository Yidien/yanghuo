import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';

export type Platform = 'web' | 'android' | 'ios';
export type FormFactor = 'mobile' | 'tablet' | 'desktop';

export function usePlatform() {
  const [platform, setPlatform] = useState<Platform>('web');
  const [formFactor, setFormFactor] = useState<FormFactor>('desktop');
  const [isNative, setIsNative] = useState(false);

  useEffect(() => {
    // Detect platform
    if (Capacitor.isNativePlatform()) {
      setIsNative(true);
      const platformStr = Capacitor.getPlatform();
      setPlatform(platformStr as Platform);
    } else {
      setIsNative(false);
      setPlatform('web');
    }

    // Detect form factor
    const updateFormFactor = () => {
      const width = window.innerWidth;
      if (width < 640) setFormFactor('mobile');
      else if (width < 1024) setFormFactor('tablet');
      else setFormFactor('desktop');
    };

    updateFormFactor();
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