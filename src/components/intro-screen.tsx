'use client';

import { useEffect, useState } from 'react';

const INTRO_DURATION_MS = 2800;

export function IntroScreen() {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsVisible(false), INTRO_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (!isVisible) return null;

  return (
    <div className="intro-screen" role="status" aria-live="polite" aria-label="Abriendo panel de Hierbabuena">
      <div className="intro-orb intro-orb-left" aria-hidden="true" />
      <div className="intro-orb intro-orb-right" aria-hidden="true" />
      <div className="intro-content">
        <div className="intro-mark" aria-hidden="true">
          <svg viewBox="0 0 120 120" fill="none">
            <circle cx="60" cy="60" r="50" className="intro-ring" />
            <path d="M60 85V42" className="intro-stem" />
            <path d="M58 59C35 57 27 41 31 25C48 26 59 37 58 59Z" className="intro-leaf intro-leaf-one" />
            <path d="M62 71C84 67 93 49 89 33C71 36 60 48 62 71Z" className="intro-leaf intro-leaf-two" />
            <path d="M58 77C42 76 34 66 35 52C50 54 59 63 58 77Z" className="intro-leaf intro-leaf-three" />
          </svg>
        </div>
        <p className="intro-eyebrow">INVERNADERO INTELIGENTE</p>
        <p className="intro-name">hierbabuena</p>
        <div className="intro-progress" aria-hidden="true"><span /></div>
        <p className="intro-message">Preparando tu cultivo</p>
      </div>
    </div>
  );
}
