import React, { useId } from 'react';
import type { ModelProviderId } from '../../types/gsc';

export interface ProviderCatalogItem {
  id: ModelProviderId;
  label: string;
  tag: string;
  defaultUrl: string;
  models: string[];
  needsKey: boolean;
}

export const PROVIDER_CATALOG: ProviderCatalogItem[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    tag: 'Gemini 4 · 长上下文首选',
    defaultUrl: 'https://generativelanguage.googleapis.com/v1beta',
    models: [
      'gemini-4-carbon',
      'gemini-4-neon',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
    ],
    needsKey: true,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    tag: 'GPT-6 系列',
    defaultUrl: 'https://api.openai.com/v1',
    models: [
      'gpt-6.2-astra',
      'gpt-6.2-sol',
      'gpt-6.1-terra',
      'gpt-6-luna',
    ],
    needsKey: true,
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    tag: 'Claude 5 · 精密长文与代码',
    defaultUrl: 'https://api.anthropic.com/v1',
    models: [
      'claude-opus-5-5',
      'claude-sonnet-5-5',
      'claude-fable-5-2',
      'claude-haiku-5-5',
    ],
    needsKey: true,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    tag: 'V4 高性价比推理',
    defaultUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-v4-pro', 'deepseek-v4.1-flash', 'deepseek-flash'],
    needsKey: true,
  },
  {
    id: 'qwen',
    label: '通义千问 Qwen',
    tag: 'Qwen 3.8 系列',
    defaultUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen3.8-max', 'qwen3.7-plus', 'qwen3.8-flash'],
    needsKey: true,
  },
  {
    id: 'moonshot',
    label: 'Moonshot Kimi',
    tag: 'K3 超长文档精读',
    defaultUrl: 'https://api.moonshot.cn/v1',
    models: ['kimi-k3.1-pro', 'kimi-k3.1-pro-highspeed', 'kimi-k3'],
    needsKey: true,
  },
  {
    id: 'mistral',
    label: 'Mistral AI',
    tag: 'Large 4 欧洲合规主力',
    defaultUrl: 'https://api.mistral.ai/v1',
    models: ['mistral-large-4', 'mistral-small-4', 'ministral-3'],
    needsKey: true,
  },
  {
    id: 'xai',
    label: 'xAI Grok',
    tag: 'Grok 4.7 实时对照',
    defaultUrl: 'https://api.x.ai/v1',
    models: ['grok-4.7', 'grok-4.6', 'grok-4.3'],
    needsKey: true,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    tag: '多模型聚合网关',
    defaultUrl: 'https://openrouter.ai/api/v1',
    models: [
      'anthropic/claude-opus-5-5',
      'google/gemini-4-carbon',
      'openai/gpt-6.2-astra',
      'deepseek/deepseek-v4-pro',
    ],
    needsKey: true,
  },
  {
    id: 'groq',
    label: 'Groq',
    tag: 'LPU 亚秒级极速推理',
    defaultUrl: 'https://api.groq.com/openai/v1',
    models: ['llama-4-maverick-17b-128e', 'qwen-3.8-27b-groq', 'gpt-oss-120b'],
    needsKey: true,
  },
  {
    id: 'ollama',
    label: 'Ollama 本地',
    tag: '离线私有部署',
    defaultUrl: 'http://127.0.0.1:11434',
    models: ['qwen3.8:27b', 'llama4:scout', 'gemma4:12b', 'qwen3-coder:30b'],
    needsKey: false,
  },
  {
    id: 'local_demo',
    label: 'GSC 本地演示引擎',
    tag: '零请求确定性',
    defaultUrl: 'local://gsc-deterministic-engine',
    models: ['gsc-local-rules-v1'],
    needsKey: false,
  },
];

export const ProviderLogo: React.FC<{
  id: ModelProviderId;
  size?: number;
  className?: string;
}> = ({ id, size = 28, className = '' }) => {
  const uid = useId().replace(/:/g, '');

  const svgProps = {
    width: size,
    height: size,
    viewBox: '0 0 32 32',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className: `shrink-0 ${className}`,
    'aria-hidden': true as const,
  };

  switch (id) {
    case 'gemini':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={`gem-bg-${uid}`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EFF6FF" />
              <stop offset="100%" stopColor="#EEF2FF" />
            </linearGradient>
            <linearGradient id={`gem-star-${uid}`} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1C7EFF" />
              <stop offset="52%" stopColor="#7C5CFF" />
              <stop offset="100%" stopColor="#E95995" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="8" fill={`url(#gem-bg-${uid})`} stroke="#D7E3FF" />
          <path
            d="M16 5.2C16.8 11.4 20.6 15.2 26.8 16C20.6 16.8 16.8 20.6 16 26.8C15.2 20.6 11.4 16.8 5.2 16C11.4 15.2 15.2 11.4 16 5.2Z"
            fill={`url(#gem-star-${uid})`}
          />
        </svg>
      );

    case 'openai':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#10A37F" />
          <g transform="translate(16 16)" stroke="#FFFFFF" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
            <path d="M0 -8.2a4.1 4.1 0 0 1 3.55 2.05l3.55 2.05a4.1 4.1 0 0 1 1.5 5.6 4.1 4.1 0 0 1-1.5 5.6L3.55 9.15a4.1 4.1 0 0 1-7.1 0L-7.1 7.1a4.1 4.1 0 0 1-1.5-5.6 4.1 4.1 0 0 1 1.5-5.6l3.55-2.05A4.1 4.1 0 0 1 0 -8.2Z" />
            <polygon points="0,-3.4 2.95,-1.7 2.95,1.7 0,3.4 -2.95,1.7 -2.95,-1.7" />
            <line x1="0" y1="-3.4" x2="3.5" y2="-6.1" />
            <line x1="2.95" y1="-1.7" x2="7.1" y2="-1.1" />
            <line x1="2.95" y1="1.7" x2="3.5" y2="6.1" />
            <line x1="0" y1="3.4" x2="-3.5" y2="6.1" />
            <line x1="-2.95" y1="1.7" x2="-7.1" y2="1.1" />
            <line x1="-2.95" y1="-1.7" x2="-3.5" y2="-6.1" />
          </g>
        </svg>
      );

    case 'anthropic':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#D97757" />
          <g transform="translate(16 16)" stroke="#FFFDFB" strokeLinecap="round">
            <line x1="0" y1="-9" x2="0" y2="-3.2" strokeWidth="2.1" />
            <line x1="0" y1="3.2" x2="0" y2="9" strokeWidth="2.1" />
            <line x1="-9" y1="0" x2="-3.2" y2="0" strokeWidth="2.1" />
            <line x1="3.2" y1="0" x2="9" y2="0" strokeWidth="2.1" />
            <line x1="-6.4" y1="-6.4" x2="-2.4" y2="-2.4" strokeWidth="2" />
            <line x1="2.4" y1="2.4" x2="6.4" y2="6.4" strokeWidth="2" />
            <line x1="6.4" y1="-6.4" x2="2.4" y2="-2.4" strokeWidth="2" />
            <line x1="-2.4" y1="2.4" x2="-6.4" y2="6.4" strokeWidth="2" />
            <line x1="-3.5" y1="-8.2" x2="-1.4" y2="-3.3" strokeWidth="1.5" />
            <line x1="3.5" y1="8.2" x2="1.4" y2="3.3" strokeWidth="1.5" />
            <line x1="8.2" y1="-3.5" x2="3.3" y2="-1.4" strokeWidth="1.5" />
            <line x1="-8.2" y1="3.5" x2="-3.3" y2="1.4" strokeWidth="1.5" />
          </g>
        </svg>
      );

    case 'deepseek':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#EEF2FF" stroke="#D2DCFF" />
          <path
            d="M24.2 15.2c-.3-4.1-3.8-7.2-8.2-7.2-4.8 0-8.6 3.5-8.6 8 0 1.4.4 2.8 1.1 3.9-.7.9-1.9 1.6-3.1 1.7 1.3 1.2 3.3 1.4 4.9.8 1.5 1 3.5 1.6 5.7 1.6 4.7 0 8.4-3.6 8.2-8.8Z"
            fill="#4D6BFE"
          />
          <path
            d="M17.2 8.2c.6-1.5 2-2.5 3.6-2.7-.2 1.3-.9 2.4-2 3.1"
            fill="#4D6BFE"
          />
          <circle cx="20.4" cy="14.4" r="1.35" fill="#FFFFFF" />
          <path
            d="M11.6 17.5c1.8 1.4 4.3 1.8 6.8 1.1"
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'qwen':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={`qwen-bg-${uid}`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#615CED" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="8" fill={`url(#qwen-bg-${uid})`} />
          <polygon
            points="16,6 24.5,11 24.5,21 16,26 7.5,21 7.5,11"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon
            points="16,10.8 20.5,13.4 20.5,18.6 16,21.2 11.5,18.6 11.5,13.4"
            fill="#FFFFFF"
            fillOpacity="0.22"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M18.2 19.6L24.2 25.2" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'moonshot':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#0F172A" />
          <path
            d="M19.8 7.6A8.8 8.8 0 1 0 24.6 20.4 7.1 7.1 0 0 1 19.8 7.6Z"
            fill="#FFFFFF"
          />
          <circle cx="22.4" cy="9.8" r="2.3" fill="#38BDF8" />
        </svg>
      );

    case 'mistral':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#FFF7ED" stroke="#FED7AA" />
          {/* Mistral iconic 5-band warm mosaic M */}
          <rect x="6" y="7.5" width="4" height="3.2" fill="#FFD800" />
          <rect x="22" y="7.5" width="4" height="3.2" fill="#FFD800" />
          <rect x="6" y="10.7" width="8" height="3.2" fill="#FFAF00" />
          <rect x="18" y="10.7" width="8" height="3.2" fill="#FFAF00" />
          <rect x="6" y="13.9" width="20" height="3.2" fill="#FF8205" />
          <rect x="6" y="17.1" width="4" height="3.2" fill="#FA500F" />
          <rect x="14" y="17.1" width="4" height="3.2" fill="#FA500F" />
          <rect x="22" y="17.1" width="4" height="3.2" fill="#FA500F" />
          <rect x="6" y="20.3" width="4" height="3.2" fill="#E10500" />
          <rect x="22" y="20.3" width="4" height="3.2" fill="#E10500" />
        </svg>
      );

    case 'xai':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#111111" />
          <path
            d="M19.5 11.2A6.8 6.8 0 1 0 21.8 19.5"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path d="M9.5 23.2L22.8 8.2" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M10.2 9.4L15.4 16" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );

    case 'openrouter':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#6366F1" />
          <circle cx="8.5" cy="16" r="2.3" fill="#FFFFFF" />
          <circle cx="23.5" cy="9.5" r="2.3" fill="#FFFFFF" />
          <circle cx="23.5" cy="22.5" r="2.3" fill="#FFFFFF" />
          <path
            d="M10.8 16h4.2l6.2-6.5M15 16l6.2 6.5"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'groq':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#F55036" />
          <path
            d="M22.2 12.2A7.2 7.2 0 1 0 23.2 16H16"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="2.1" fill="#FFFFFF" />
        </svg>
      );

    case 'ollama':
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#18181B" />
          <path
            d="M10.5 24.5v-6.2c0-4.2 2.2-6.3 5.5-6.3s5.5 2.1 5.5 6.3v6.2"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M11.8 12.5 10 6.5l4 2.8M20.2 12.5 22 6.5l-4 2.8"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="13.8" cy="16.5" r="1.1" fill="#FFFFFF" />
          <circle cx="18.2" cy="16.5" r="1.1" fill="#FFFFFF" />
          <path d="M14.7 19.6c.8.6 1.8.6 2.6 0" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'local_demo':
    default:
      return (
        <svg {...svgProps}>
          <rect width="32" height="32" rx="8" fill="#FDF2F8" stroke="#FBCFE8" />
          <path
            d="M8.5 10.2C8.5 8.5 10.2 7.6 12.8 7.8c3.2.2 6.4 0 9-.5 1.3-.2 2.2.8 1.5 2.2-.5 1.2-1.8 1.9-3.2 1.7-2.2-.2-2.6.2-2.8 2.3-.2 2-.2 4.3 1.3 5.2 1.3.7 2.8.2 3.7-.3.9-.4 1.1.5.5 1.7-1.1 1.5-3.5 2.3-6.2 1.5-2.5-.7-3.6-2.7-3.2-5.7.2-2.5.4-4.1-1.3-4.4-1.3-.2-2.2-.6-2.6-1.3Z"
            fill="var(--gsc-tau)"
          />
          <circle cx="16" cy="13.2" r="1.05" fill="#111111" />
          <circle cx="18.8" cy="13.2" r="1.05" fill="#111111" />
        </svg>
      );
  }
};
