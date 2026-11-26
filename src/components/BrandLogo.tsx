import { motion } from 'motion/react';

interface BrandLogoProps {
  size?: 'sm' | 'md';
}

export default function BrandLogo({ size = 'sm' }: BrandLogoProps) {
  const iconSize = size === 'md' ? 32 : 28;
  const textClass =
    size === 'md'
      ? 'font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0'
      : 'font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group">
      <motion.svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
        initial={{ scale: 0.92, opacity: 0.85 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.06 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <rect x="2" y="2" width="32" height="32" rx="9" fill="#0F766E" />
        <path
          d="M18 9V27M9 18H27"
          stroke="#14B8A6"
          strokeOpacity="0.35"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <motion.path
          d="M7.5 18.5H12.5L15 12.5L18.5 24L21.5 16L23.5 18.5H28.5"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0.2, opacity: 0.6 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{
            duration: 1.1,
            ease: [0.16, 1, 0.3, 1],
          }}
        />
      </motion.svg>
      <span className={textClass}>Ayussh Hospitals</span>
    </span>
  );
}
