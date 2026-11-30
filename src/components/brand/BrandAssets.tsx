import React from 'react';

interface LogoProps {
  height?: number;
  className?: string;
}

/**
 * GSC 几何方块字标（透明底，无描边无投影，最小高度 20pt）
 */
export const GSCLogo: React.FC<LogoProps> = ({ height = 22, className = '' }) => {
  const safeHeight = Math.max(20, height);
  return (
    <svg
      height={safeHeight}
      viewBox="0 0 112 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="GSC"
    >
      {/* G */}
      <path
        d="M2 2H34V11H12V25H24V18H17V14H34V34H2V2Z"
        fill="currentColor"
      />
      {/* S */}
      <path
        d="M40 2H72V11H50V14H72V34H40V25H62V22H40V2Z"
        fill="currentColor"
      />
      {/* C */}
      <path
        d="M78 2H110V11H88V25H110V34H78V2Z"
        fill="currentColor"
      />
    </svg>
  );
};

interface SpiritProps {
  size?: number;
  className?: string;
}

/**
 * 伴灵 Tau（主）：粉色笔画状小生物，一对黑眼睛。用于引导、空态、思考态。
 */
export const TauSpirit: React.FC<SpiritProps> = ({ size = 56, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="伴灵 Tau"
    >
      <path
        d="M15 20C14 14 21 11 31 12C43 13 55 12 64 10C69 9 72 13 69 19C67 24 62 27 56 26C48 25 46 27 45 35C44 43 44 52 50 56C55 59 61 57 65 55C68 53 69 57 67 62C63 68 53 71 42 68C32 65 28 57 29 45C30 35 31 28 24 27C19 26 16 24 15 20Z"
        fill="var(--gsc-tau)"
      />
      {/* 一对黑眼睛 */}
      <ellipse cx="44" cy="30" rx="2.6" ry="3.8" fill="#111111" />
      <ellipse cx="53.5" cy="30" rx="2.6" ry="3.8" fill="#111111" />
    </svg>
  );
};

/**
 * 伴灵 Gamma（备）：黄色蜷曲小生物，用于“另一个视角”场景。
 */
export const GammaSpirit: React.FC<SpiritProps> = ({ size = 52, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="伴灵 Gamma"
    >
      <path
        d="M54 14C62 12 65 18 59 22C50 27 44 33 46 41C48 49 58 53 56 62C54 70 40 73 30 68C22 64 21 56 26 53C30 51 35 55 39 54C43 53 42 47 36 42C28 35 28 23 36 17C42 13 48 15 54 14Z"
        fill="var(--gsc-gamma)"
      />
      <ellipse cx="38" cy="27" rx="2.5" ry="3.6" fill="#111111" />
      <ellipse cx="47" cy="27" rx="2.5" ry="3.6" fill="#111111" />
    </svg>
  );
};

/**
 * 三枚渐变光球（Chat 思考态，替代转圈骨架）
 */
export const ThinkingOrbs: React.FC<{ label?: string }> = ({ label = 'Tau 正在整理提案…' }) => {
  return (
    <div className="inline-flex items-center gap-3 py-1" role="status" aria-live="polite">
      <div className="flex items-center gap-1.5">
        <span
          className="gsc-orb h-2.5 w-2.5 rounded-full"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #f79fc3, var(--gsc-tau))',
          }}
        />
        <span
          className="gsc-orb h-2.5 w-2.5 rounded-full"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #f3a8c7, #b56888)',
          }}
        />
        <span
          className="gsc-orb h-2.5 w-2.5 rounded-full"
          style={{
            background: 'radial-gradient(circle at 30% 30%, #d8d8d8, #777777)',
          }}
        />
      </div>
      <span className="text-[12px] text-[var(--gsc-ink-muted)]">{label}</span>
    </div>
  );
};
