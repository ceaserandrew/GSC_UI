import React from 'react';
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
    tag: '长上下文首选',
    defaultUrl: 'https://generativelanguage.googleapis.com/v1beta',
    models: ['gemini-2.5-pro-context', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'],
    needsKey: true,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    tag: 'GPT / o3 系列',
    defaultUrl: 'https://api.openai.com/v1',
    models: ['gpt-4.1', 'gpt-4o', 'o3-mini'],
    needsKey: true,
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    tag: '精密文本梳理',
    defaultUrl: 'https://api.anthropic.com/v1',
    models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet', 'claude-3-5-haiku'],
    needsKey: true,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    tag: '中文推理',
    defaultUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-reasoner', 'deepseek-chat'],
    needsKey: true,
  },
  {
    id: 'qwen',
    label: '通义千问 Qwen',
    tag: 'DashScope',
    defaultUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    models: ['qwen-max-latest', 'qwen-plus', 'qwq-32b'],
    needsKey: true,
  },
  {
    id: 'moonshot',
    label: 'Moonshot Kimi',
    tag: '中文长文读取',
    defaultUrl: 'https://api.moonshot.cn/v1',
    models: ['kimi-k2-0711-preview', 'moonshot-v1-128k'],
    needsKey: true,
  },
  {
    id: 'mistral',
    label: 'Mistral AI',
    tag: '欧洲开源商业',
    defaultUrl: 'https://api.mistral.ai/v1',
    models: ['mistral-large-latest', 'codestral-latest'],
    needsKey: true,
  },
  {
    id: 'xai',
    label: 'xAI Grok',
    tag: '实时对照',
    defaultUrl: 'https://api.x.ai/v1',
    models: ['grok-3', 'grok-3-mini'],
    needsKey: true,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    tag: '多模型聚合网关',
    defaultUrl: 'https://openrouter.ai/api/v1',
    models: ['anthropic/claude-sonnet-4', 'google/gemini-2.5-pro', 'openai/gpt-4.1'],
    needsKey: true,
  },
  {
    id: 'groq',
    label: 'Groq',
    tag: '低延迟 LPU',
    defaultUrl: 'https://api.groq.com/openai/v1',
    models: ['llama-3.3-70b-versatile', 'qwen-qwq-32b'],
    needsKey: true,
  },
  {
    id: 'ollama',
    label: 'Ollama 本地',
    tag: '离线私有部署',
    defaultUrl: 'http://127.0.0.1:11434',
    models: ['qwen2.5:14b-instruct', 'llama3.3:70b', 'deepseek-r1:14b'],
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

export const ProviderLogo: React.FC<{ id: ModelProviderId; size?: number }> = ({
  id,
  size = 20,
}) => {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className: 'shrink-0',
    'aria-hidden': true as const,
  };

  switch (id) {
    case 'gemini':
      return (
        <svg {...props}>
          <path
            d="M12 2C12.7 7.3 16.7 11.3 22 12C16.7 12.7 12.7 16.7 12 22C11.3 16.7 7.3 12.7 2 12C7.3 11.3 11.3 7.3 12 2Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'openai':
      return (
        <svg {...props} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M12 3.5a4 4 0 0 1 3.5 2l3.4 2a4 4 0 0 1 1.5 5.4 4 4 0 0 1-1.5 5.5l-3.4 2a4 4 0 0 1-7 0l-3.4-2a4 4 0 0 1-1.5-5.5A4 4 0 0 1 5.1 7.5l3.4-2a4 4 0 0 1 3.5-2Z" />
          <polygon points="12,8.5 15,10.2 15,13.8 12,15.5 9,13.8 9,10.2" />
        </svg>
      );

    case 'anthropic':
      return (
        <svg {...props}>
          <path
            d="M14.2 4h2.5L21 20h-2.4l-1-3.8h-4.7l-1 3.8H9.5L14.2 4Zm1.2 4.3-1.8 5.9h3.5l-1.7-5.9ZM6.5 4h2.4l4.3 16h-2.4L6.5 4Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'deepseek':
      return (
        <svg {...props} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 13.5C4 9.5 7.5 6.5 12.5 6.5c4 0 7 2.5 7.5 6 0 3.5-3 6-7.5 6-2.5 0-4.7-.8-6.2-2.2" />
          <path d="M3 15.5c1.8-.5 3.2-1.8 4-3.5" />
          <circle cx="15" cy="11.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'qwen':
      return (
        <svg {...props} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
          <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
          <polygon points="12,7.5 16.5,10 16.5,14.5 12,17 7.5,14.5 7.5,10" />
          <path d="M14.5 15.5 19 19" strokeLinecap="round" />
        </svg>
      );

    case 'moonshot':
      return (
        <svg {...props}>
          <path
            d="M15.8 4.4A8.2 8.2 0 1 0 19.6 15.8 6.5 6.5 0 0 1 15.8 4.4Z"
            fill="currentColor"
          />
          <circle cx="17.5" cy="6.5" r="2" fill="currentColor" />
        </svg>
      );

    case 'mistral':
      return (
        <svg {...props}>
          <rect x="3" y="5" width="3.2" height="3.2" fill="currentColor" />
          <rect x="17.8" y="5" width="3.2" height="3.2" fill="currentColor" />
          <rect x="3" y="8.6" width="6.6" height="3.2" fill="currentColor" />
          <rect x="14.4" y="8.6" width="6.6" height="3.2" fill="currentColor" />
          <rect x="3" y="12.2" width="18" height="3.2" fill="currentColor" />
          <rect x="3" y="15.8" width="3.2" height="3.2" fill="currentColor" />
          <rect x="10.4" y="15.8" width="3.2" height="3.2" fill="currentColor" />
          <rect x="17.8" y="15.8" width="3.2" height="3.2" fill="currentColor" />
        </svg>
      );

    case 'xai':
      return (
        <svg {...props}>
          <path d="M5 4h3.2l10.8 16h-3.2L5 4Z" fill="currentColor" />
          <path d="M16.2 4H19l-5.2 7.2-1.5-2.1L16.2 4ZM5 20h2.8l4.4-6-1.5-2.1L5 20Z" fill="currentColor" />
        </svg>
      );

    case 'openrouter':
      return (
        <svg {...props} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="5.5" cy="12" r="2" />
          <circle cx="18.5" cy="6.5" r="2" />
          <circle cx="18.5" cy="17.5" r="2" />
          <path d="M7.5 12h4l5-5.5M11.5 12l5 5.5" />
        </svg>
      );

    case 'groq':
      return (
        <svg {...props} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.5 8.5A6.5 6.5 0 1 0 18.5 12H12" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'ollama':
      return (
        <svg {...props} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7.5 19v-5.5C7.5 10.5 9.2 9 12 9s4.5 1.5 4.5 4.5V19" />
          <path d="M8.5 9.5 7 4.5l3 2.2M15.5 9.5 17 4.5l-3 2.2" />
          <circle cx="10.2" cy="12.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="13.8" cy="12.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'local_demo':
    default:
      return (
        <svg {...props}>
          <path
            d="M4 6.5C4 5 5.5 4.2 8 4.4c3 .2 6 0 8.5-.4 1.2-.2 2 .7 1.4 2-.5 1.1-1.6 1.8-3 1.6-2-.2-2.4.2-2.6 2.1-.2 1.9-.2 4 1.2 4.8 1.2.7 2.6.2 3.5-.3.8-.4 1 .5.5 1.6-1 1.4-3.3 2.1-5.8 1.4-2.3-.7-3.3-2.5-3-5.3.2-2.3.4-3.8-1.2-4.1-1.2-.2-2-.6-2.5-1.3Z"
            fill="var(--gsc-tau)"
          />
          <circle cx="11.5" cy="9.2" r="0.9" fill="#111111" />
          <circle cx="14" cy="9.2" r="0.9" fill="#111111" />
        </svg>
      );
  }
};
