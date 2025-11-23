'use client';

import dynamic from 'next/dynamic';
import { useMemo } from 'react';

const WorkshopScene = dynamic(() => import('../components/WorkshopScene'), { ssr: false });

export default function Page() {
  const prompt = useMemo(() => (
    'A 10-meter wide cinematic shot inside the Per-nefer embalming workshop, ' +
    'dim torchlight revealing priests preparing a high-status Egyptian body, ' +
    'stone walls covered in hieroglyphs, incense smoke rising, realistic dramatic lighting, ' +
    'ultra-detailed textures, photographic realism, wide-angle perspective.'
  ), []);

  return (
    <main style={{ width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: 16, left: 16, zIndex: 2, maxWidth: 520, lineHeight: 1.4 }}>
        <h1 style={{ margin: 0, fontSize: 18, letterSpacing: 0.5 }}>Per?nefer Embalming Workshop</h1>
        <p style={{ margin: '6px 0 0 0', opacity: 0.8 }}>{prompt}</p>
      </div>
      <WorkshopScene />
    </main>
  );
}
