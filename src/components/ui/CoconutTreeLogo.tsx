import { useEffect } from 'react';
import { motion, useAnimation } from 'framer-motion';

// Modern, original coconut tree logo with animated leaves and falling coconut
export default function CoconutTreeLogo({ size = 96 }) {
  const leafControls = useAnimation();
  const coconutControls = useAnimation();

  // Animate leaves with a more natural sway
  useEffect(() => {
    leafControls.start({
      rotate: [0, 14, -12, 0],
      transition: { duration: 2.7, repeat: Infinity, ease: 'easeInOut' },
    });
  }, [leafControls]);

  // Animate coconut falling with bounce and trunk bump every 5 seconds
  useEffect(() => {
    const loop = () => {
      coconutControls.start({
        y: [0, 10, 18, 32, 38, 44, 40, 44, 56, 54, 56],
        x: [0, 0, 2, 4, 2, 0, -2, -4, -2, 0, 0], // simulate bumping off trunk
        opacity: [1, 1, 1, 1, 1, 1, 1, 1, 1, 0.7, 0],
        transition: {
          duration: 2.2,
          times: [0, 0.1, 0.18, 0.32, 0.38, 0.44, 0.5, 0.6, 0.8, 0.95, 1],
          ease: 'easeInOut',
          repeat: 0,
        },
      });
      setTimeout(() => {
        coconutControls.set({ y: 0, x: 0, opacity: 1 });
      }, 2200);
    };
    loop();
    const interval = setInterval(loop, 5000);
    return () => clearInterval(interval);
  }, [coconutControls]);

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block' }}
    >
      {/* Trunk with gradient */}
      <defs>
        <linearGradient id="trunkGradient" x1="0" y1="24" x2="0" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A0522D" />
          <stop offset="1" stopColor="#7C3F1C" />
        </linearGradient>
        <radialGradient id="leafGradient" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#4ADE80" />
          <stop offset="100%" stopColor="#166534" />
        </radialGradient>
      </defs>
  <rect x="29" y="24" width="6" height="28" rx="3" fill="url(#trunkGradient)" />
  {/* Trunk streaks for realism */}
  <path d="M31 26 V50" stroke="#8B5C2A" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
  <path d="M33 28 V52" stroke="#A97B50" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
  <path d="M32 30 V48" stroke="#7C3F1C" strokeWidth="0.8" strokeLinecap="round" opacity="0.6" />
      {/* Swaying leaves group - horizontal, tree-like canopy */}
      <motion.g animate={leafControls} style={{ transformOrigin: '32px 24px' }}>
        {/* Central leaf (top) */}
        <path d="M32 24 C18 6, 46 6, 32 24" stroke="url(#leafGradient)" strokeWidth="4" fill="none" />
        {/* Horizontal leaves, same style as top, fanned out left/right */}
        <path d="M32 24 C8 12, 56 12, 32 24" stroke="url(#leafGradient)" strokeWidth="3" fill="none" />
        <path d="M32 24 C4 20, 60 20, 32 24" stroke="url(#leafGradient)" strokeWidth="2" fill="none" />
        <path d="M32 24 C12 18, 52 18, 32 24" stroke="url(#leafGradient)" strokeWidth="2" fill="none" />
        <path d="M32 24 C24 16, 40 16, 32 24" stroke="url(#leafGradient)" strokeWidth="2" fill="none" />
        <path d="M32 24 C10 24, 54 24, 32 24" stroke="url(#leafGradient)" strokeWidth="2" fill="none" />
        <path d="M32 24 C16 28, 48 28, 32 24" stroke="url(#leafGradient)" strokeWidth="2" fill="none" />
        <path d="M32 24 C28 32, 36 32, 32 24" stroke="url(#leafGradient)" strokeWidth="2" fill="none" />
      </motion.g>
      {/* Coconut with shadow and falling animation, now with bounce and trunk bump */}
      <motion.ellipse
        animate={coconutControls}
        cx="32"
        cy="22"
        rx="4"
        ry="3"
        fill="#6B3E26"
        style={{ filter: 'drop-shadow(0 2px 2px #0003)' }}
      />
      {/* Ground shadow for realism */}
      <ellipse cx="32" cy="56" rx="10" ry="3" fill="#0002" />
    </motion.svg>
  );
}
