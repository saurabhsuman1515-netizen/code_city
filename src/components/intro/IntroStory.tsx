'use client';

import { motion } from 'framer-motion';

export const INTRO_PLAYED_SESSION_KEY = 'codecity-intro-played-v2';

export function IntroStory({
  runId,
  reducedMotion,
}: {
  runId: number;
  reducedMotion: boolean;
}) {
  const animateStory = runId > 0 && !reducedMotion;

  return (
    <figure
      role="img"
      aria-label="Files drift into districts, rise into buildings, a risky module turns red, and cyan dependency roads connect the city."
      className="pointer-events-none absolute bottom-12 left-3 z-10 w-[min(360px,calc(100%-1.5rem))] overflow-hidden rounded-lg border border-white/10 bg-[#07100c]/90 p-3 shadow-xl backdrop-blur-sm sm:bottom-14 sm:left-4 sm:p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#A7B8AC] sm:text-[10px]">
          Files become a city
        </span>
        <span className="font-mono text-[9px] text-[#6D8978]">TREE → CITY</span>
      </div>

      <svg
        aria-hidden="true"
        viewBox="0 0 480 220"
        className="mt-2 h-auto w-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M37 188C84 188 85 168 120 168S175 190 220 181 291 167 328 180 385 185 443 155" stroke="#193C2B" strokeWidth="2" />
        <motion.path
          d="M37 188C84 188 85 168 120 168S175 190 220 181 291 167 328 180 385 185 443 155"
          stroke="#4BA6A8"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={animateStory ? { pathLength: 0, opacity: 0.3 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ delay: 2.15, duration: 0.65, ease: 'easeOut' }}
        />
        <motion.path
          d="M150 177C158 150 190 146 222 151M278 168C292 137 328 133 353 143"
          stroke="#34C785"
          strokeWidth="1.5"
          strokeLinecap="round"
          initial={animateStory ? { pathLength: 0, opacity: 0.2 } : false}
          animate={{ pathLength: 1, opacity: 0.8 }}
          transition={{ delay: 2.28, duration: 0.5, ease: 'easeOut' }}
        />

        <g opacity="0.5">
          <path d="M105 186H170V199H105zM190 186H260V199H190zM280 186H350V199H280zM370 186H440V199H370z" fill="#10251A" stroke="#1D4430" />
          <text x="113" y="209" fill="#7D9B87" fontSize="9" fontFamily="monospace">src/</text>
          <text x="205" y="209" fill="#7D9B87" fontSize="9" fontFamily="monospace">api/</text>
          <text x="291" y="209" fill="#7D9B87" fontSize="9" fontFamily="monospace">db/</text>
          <text x="378" y="209" fill="#7D9B87" fontSize="9" fontFamily="monospace">ui/</text>
        </g>

        <motion.text
          x="116"
          y="69"
          fill="#CFE0D5"
          fontSize="10"
          fontFamily="monospace"
          initial={animateStory ? { x: 18, y: 28, opacity: 0 } : false}
          animate={{ x: 116, y: 69, opacity: 1 }}
          transition={{ delay: 0.08, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        >
          src/auth/session.ts
        </motion.text>
        <motion.text
          x="213"
          y="91"
          fill="#CFE0D5"
          fontSize="10"
          fontFamily="monospace"
          initial={animateStory ? { x: 375, y: 28, opacity: 0 } : false}
          animate={{ x: 213, y: 91, opacity: 1 }}
          transition={{ delay: 0.22, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        >
          api/router.ts
        </motion.text>
        <motion.text
          x="326"
          y="61"
          fill="#CFE0D5"
          fontSize="10"
          fontFamily="monospace"
          initial={animateStory ? { x: 250, y: 5, opacity: 0 } : false}
          animate={{ x: 326, y: 61, opacity: 1 }}
          transition={{ delay: 0.36, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        >
          db/client.ts
        </motion.text>

        <motion.rect
          x="128"
          y="112"
          width="27"
          height="56"
          rx="2"
          fill="#24865A"
          initial={animateStory ? { y: 168, height: 0 } : false}
          animate={{ y: 112, height: 56 }}
          transition={{ delay: 0.82, duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.rect
          x="166"
          y="132"
          width="25"
          height="36"
          rx="2"
          fill="#37A66D"
          initial={animateStory ? { y: 168, height: 0 } : false}
          animate={{ y: 132, height: 36 }}
          transition={{ delay: 0.94, duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.rect
          x="222"
          y="120"
          width="29"
          height="48"
          rx="2"
          fill="#C94A4A"
          initial={animateStory ? { y: 168, height: 0, fill: '#8B6B50' } : false}
          animate={{ y: 120, height: 48, fill: '#C94A4A' }}
          transition={{ delay: 1.04, duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.rect
          x="265"
          y="143"
          width="25"
          height="25"
          rx="2"
          fill="#3B9C9C"
          initial={animateStory ? { y: 168, height: 0 } : false}
          animate={{ y: 143, height: 25 }}
          transition={{ delay: 1.14, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.rect
          x="326"
          y="117"
          width="28"
          height="51"
          rx="2"
          fill="#2C9663"
          initial={animateStory ? { y: 168, height: 0 } : false}
          animate={{ y: 117, height: 51 }}
          transition={{ delay: 1.24, duration: 0.54, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.rect
          x="365"
          y="136"
          width="26"
          height="32"
          rx="2"
          fill="#50A7A2"
          initial={animateStory ? { y: 168, height: 0 } : false}
          animate={{ y: 136, height: 32 }}
          transition={{ delay: 1.34, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        />

        <motion.g
          initial={animateStory ? { opacity: 0, y: 5 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.85, duration: 0.3 }}
        >
          <rect x="205" y="101" width="65" height="15" rx="7.5" fill="#481F20" stroke="#C94A4A" />
          <text x="237.5" y="111.5" fill="#FFD4D0" fontSize="8" textAnchor="middle" fontFamily="monospace">risk hotspot</text>
        </motion.g>

        <g>
          <path d="M42 184V143M42 159L31 148M42 166L54 151" stroke="#8C6847" strokeWidth="3" strokeLinecap="round" />
          <circle cx="34" cy="142" r="11" fill="#28794F" />
          <circle cx="48" cy="138" r="13" fill="#34A66C" />
          <circle cx="42" cy="126" r="10" fill="#45B879" />
        </g>
        <motion.g
          initial={animateStory ? { x: 0, y: 12, opacity: 0 } : false}
          animate={{ x: 18, y: -3, opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.65, ease: 'easeInOut' }}
        >
          <ellipse cx="43" cy="116" rx="5" ry="3" fill="#D4A853" transform="rotate(-28 43 116)" />
          <ellipse cx="51" cy="116" rx="5" ry="3" fill="#E07A5F" transform="rotate(28 51 116)" />
          <path d="M47 114V120" stroke="#F3D28B" strokeWidth="1.2" strokeLinecap="round" />
        </motion.g>
      </svg>
      <figcaption className="sr-only">
        File paths settle into directory districts and grow into buildings. A risk hotspot is marked in red, and dependency roads light up in cyan.
      </figcaption>
    </figure>
  );
}
