import type {
  BillingCycle,
  ModelTierId,
  PlanTierId,
} from '../types/gsc';

export interface ModelTierMeta {
  id: ModelTierId;
  label: string;
  shortTag: string;
  engineLabel: string;
  modelName: string;
  effort: 'balanced' | 'high' | 'xhigh';
  description: string;
  latencyHint: string;
}

export const MODEL_TIERS: ModelTierMeta[] = [
  {
    id: 'fast',
    label: 'Fast',
    shortTag: '极速',
    engineLabel: 'DeepSeek Flash',
    modelName: 'deepseek-flash',
    effort: 'balanced',
    description: '毫秒级上下文召回、摘要提取与快速日常问答',
    latencyHint: '~0.4s 首字',
  },
  {
    id: 'heavy',
    label: 'Heavy',
    shortTag: '均衡深度',
    engineLabel: 'DeepSeek V4.1',
    modelName: 'deepseek-v4.1-flash',
    effort: 'high',
    description: '多文档综合推演、自动化管线与结构化对象起草',
    latencyHint: '~1.1s 首字',
  },
  {
    id: 'max',
    label: 'MAX',
    shortTag: '旗舰推理',
    engineLabel: 'DeepSeek V4 Pro',
    modelName: 'deepseek-v4-pro',
    effort: 'xhigh',
    description: '长链条逻辑反思、@Gamma 跨视角反方对照与复杂决策核验',
    latencyHint: '深度思考链',
  },
];

export function getModelTierMeta(tierId?: ModelTierId): ModelTierMeta {
  return MODEL_TIERS.find((t) => t.id === tierId) ?? MODEL_TIERS[1];
}

export function inferTierFromModelName(modelName: string): ModelTierId {
  if (modelName === 'deepseek-flash') return 'fast';
  if (modelName === 'deepseek-v4-pro') return 'max';
  return 'heavy';
}

export interface SubscriptionPlanSpec {
  id: PlanTierId;
  name: string;
  tagline: string;
  badge?: string;
  monthlyCny: number;
  monthlyUsd: number;
  yearlyMonthlyCny: number;
  yearlyMonthlyUsd: number;
  allowCustomApi: boolean;
  quotas: Record<ModelTierId, number>;
  features: string[];
}

export const SUBSCRIPTION_PLANS: SubscriptionPlanSpec[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: '适合个人轻度梳理与体验 GSC 上下文协议',
    monthlyCny: 0,
    monthlyUsd: 0,
    yearlyMonthlyCny: 0,
    yearlyMonthlyUsd: 0,
    allowCustomApi: false,
    quotas: {
      fast: 300,
      heavy: 60,
      max: 12,
    },
    features: [
      '每月 300 次 Fast · DeepSeek 极速调用',
      '每月 60 次 Heavy · 深度综合推理',
      '每月 12 次 MAX · 旗舰长链条思考',
      '内置 3 个协作 Cluster 与提案锁保护',
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    tagline: '为高频研究者解锁高配额 DeepSeek 挡位与自有 API',
    badge: '最受欢迎',
    monthlyCny: 68,
    monthlyUsd: 9.9,
    yearlyMonthlyCny: 54,
    yearlyMonthlyUsd: 7.9,
    allowCustomApi: true,
    quotas: {
      fast: 3000,
      heavy: 800,
      max: 180,
    },
    features: [
      '每月 3,000 次 Fast / 800 次 Heavy / 180 次 MAX',
      '解锁自定义第三方 API（OpenAI / Claude / Gemini / Ollama）',
      '支持任务路由矩阵按任务独立绑定外部模型',
      '自动化常驻代理队列扩容至 20 条并支持即时试跑',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: '面向高密度团队决策与多 Agent 协同工作流',
    badge: '无限流通道',
    monthlyCny: 198,
    monthlyUsd: 28,
    yearlyMonthlyCny: 158,
    yearlyMonthlyUsd: 22,
    allowCustomApi: true,
    quotas: {
      fast: 12000,
      heavy: 3600,
      max: 900,
    },
    features: [
      '每月 12,000 次 Fast / 3,600 次 Heavy / 900 次 MAX',
      '全量开放自有 API 密钥托管与自定义网关端点',
      '优先高并发 DeepSeek MAX 推理通道与低延迟队列',
      '无限量 Cluster、Webhook 与多成员上下文交接导出',
    ],
  },
];

export function getPlanSpec(planId: PlanTierId): SubscriptionPlanSpec {
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId) ?? SUBSCRIPTION_PLANS[0];
}

export function getPlanCharge(
  plan: SubscriptionPlanSpec,
  cycle: BillingCycle
): { cny: number; usd: number; unitCny: number; unitUsd: number } {
  if (plan.id === 'free') {
    return { cny: 0, usd: 0, unitCny: 0, unitUsd: 0 };
  }
  if (cycle === 'yearly') {
    return {
      cny: plan.yearlyMonthlyCny * 12,
      usd: Number((plan.yearlyMonthlyUsd * 12).toFixed(2)),
      unitCny: plan.yearlyMonthlyCny,
      unitUsd: plan.yearlyMonthlyUsd,
    };
  }
  return {
    cny: plan.monthlyCny,
    usd: plan.monthlyUsd,
    unitCny: plan.monthlyCny,
    unitUsd: plan.monthlyUsd,
  };
}
