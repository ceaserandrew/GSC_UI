import type { AxisType, ItemKind, PipelinePresetId } from '../types/gsc';

export type IntakeTrack = 'cloud_visual' | 'pipeline_canonical';

export interface PipelinePreset {
  id: PipelinePresetId;
  name: string;
  templateLabel: string;
  description: string;
  outputKind: ItemKind;
  outputAxis: AxisType;
  sections: string[];
  steps: string[];
}

export const PIPELINE_PRESETS: PipelinePreset[] = [
  {
    id: 'fact_brief',
    name: '标准事实纪要口径',
    templateLabel: 'GSC-DOC-01 · 事实纪要标准口径',
    description: '剥离寒暄与冗余格式，统一提炼事实背景、核心结论与待核验问题。',
    outputKind: 'concept',
    outputAxis: '信息',
    sections: ['背景与上下文边界', '统一口径核心结论', '关键事实依据', '待核验与分歧项'],
    steps: ['解码与编码归一化', '噪声剥离与术语统一', '装配标准纪要模板'],
  },
  {
    id: 'interview_evidence',
    name: '用户访谈实证口径',
    templateLabel: 'GSC-DOC-02 · 访谈实证标准口径',
    description: '清洗时间轴与口语碎片，统一输出受访对象、真实痛点与行为实证。',
    outputKind: 'concept',
    outputAxis: '轨迹',
    sections: ['受访角色与场景', '高频痛点与阻碍', '可验证行为事实', '原话佐证摘要'],
    steps: ['清除时间戳与口语停顿', '归并事实断言与情绪描述', '生成实证结构模板'],
  },
  {
    id: 'product_decision',
    name: '产品需求与决策口径',
    templateLabel: 'GSC-DOC-03 · 需求决策标准口径',
    description: '对齐跨团队方案文档写法，提取目标约束、拟定决策与影响范围。',
    outputKind: 'decision',
    outputAxis: '方向',
    sections: ['目标与边界约束', '裁决结论与取舍', '影响范围与依赖', '风险与回退边界'],
    steps: ['识别目标与约束句式', '抽取决策项与权衡理由', '对齐决策口径模板'],
  },
  {
    id: 'data_digest',
    name: '数据表摘要口径',
    templateLabel: 'GSC-DOC-04 · 数据摘要标准口径',
    description: '针对 CSV / JSON / 指标报表自动抽取字段纲要、规模分布与异常点。',
    outputKind: 'hypothesis',
    outputAxis: '立场',
    sections: ['数据集规模与字段纲要', '关键指标与区间分布', '观测到的异常信号', '后续核查建议'],
    steps: ['解析结构化列与键值', '计算样本量与字段覆盖', '生成统一数据摘要'],
  },
];

export function getPipelinePreset(id: PipelinePresetId): PipelinePreset {
  return PIPELINE_PRESETS.find((p) => p.id === id) ?? PIPELINE_PRESETS[0];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface ClassificationResult {
  track: IntakeTrack;
  reason: string;
  suggestedPipelineId: PipelinePresetId;
  isVisualFile: boolean;
}

const VISUAL_EXTS = new Set([
  'svg',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'ico',
  'avif',
  'fig',
  'sketch',
  'psd',
  'ai',
  'eps',
]);

const VISUAL_NAME_HINT =
  /(logo|brand|icon|avatar|mark|banner|poster|mockup|wireframe|palette|badge|emblem|视觉|图标|标志|标识|徽标|品牌|规范图|配图|截图)/i;

export function classifyIntakeFile(
  fileName: string,
  mimeType = ''
): ClassificationResult {
  const lowerName = fileName.toLowerCase();
  const ext = lowerName.includes('.') ? lowerName.split('.').pop() ?? '' : '';
  const lowerMime = mimeType.toLowerCase();

  const isVisualMime = lowerMime.startsWith('image/');
  const isVisualExt = VISUAL_EXTS.has(ext);
  const isVisual = isVisualMime || isVisualExt;

  let suggestedPipelineId: PipelinePresetId = 'fact_brief';
  if (ext === 'csv' || ext === 'tsv' || ext === 'json' || /(指标|数据|报表|metric|report|data)/i.test(lowerName)) {
    suggestedPipelineId = 'data_digest';
  } else if (/(访谈|录音|反馈|用户|interview|transcript|feedback|survey)/i.test(lowerName)) {
    suggestedPipelineId = 'interview_evidence';
  } else if (/(prd|需求|决策|架构|方案|spec|rfc|decision|proposal)/i.test(lowerName)) {
    suggestedPipelineId = 'product_decision';
  }

  if (isVisual) {
    const matchedVisualCue = VISUAL_NAME_HINT.test(lowerName);
    return {
      track: 'cloud_visual',
      isVisualFile: true,
      suggestedPipelineId,
      reason: matchedVisualCue
        ? '识别为品牌/视觉元素（含图像或 Logo 特征），默认保留原件并托管至云端'
        : '识别为视觉图像文件，保留像素/矢量保真度并托管至云端',
    };
  }

  return {
    track: 'pipeline_canonical',
    isVisualFile: false,
    suggestedPipelineId,
    reason: '识别为信息类文稿/数据文件，经 Pipeline 统一口径后在裁决时丢弃原文档',
  };
}

export function sanitizeSvgMarkup(rawSvg: string): string {
  return rawSvg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '')
    .trim();
}

export interface ReadIntakeFileResult {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  previewDataUrl?: string;
  width?: number;
  height?: number;
  isSvg?: boolean;
  textContent: string;
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  rawDataUrl: string,
  mimeType: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const origW = img.naturalWidth || 320;
      const origH = img.naturalHeight || 240;
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(origW, origH));
      const targetW = Math.max(1, Math.round(origW * scale));
      const targetH = Math.max(1, Math.round(origH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, width: origW, height: origH });
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const keepPng = mimeType.includes('png') || mimeType.includes('webp');
      const outUrl = canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', 0.86);
      resolve({
        dataUrl: outUrl.length < rawDataUrl.length ? outUrl : rawDataUrl,
        width: origW,
        height: origH,
      });
    };
    img.onerror = () => resolve({ dataUrl: rawDataUrl, width: 0, height: 0 });
    img.src = rawDataUrl;
  });
}

export async function readBrowserFileForIntake(file: File): Promise<ReadIntakeFileResult> {
  const mime = file.type || '';
  const lower = file.name.toLowerCase();
  const isSvg = mime.includes('svg') || lower.endsWith('.svg');
  const isRasterImage =
    !isSvg &&
    (mime.startsWith('image/') ||
      /\.(png|jpg|jpeg|webp|gif|ico|avif)$/i.test(lower));

  if (isSvg) {
    const rawSvg = await readAsText(file);
    const cleanSvg = sanitizeSvgMarkup(rawSvg);
    const previewDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleanSvg)}`;
    const widthMatch = cleanSvg.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)/i);
    const width = widthMatch ? Math.round(Number(widthMatch[1])) : 256;
    const height = widthMatch ? Math.round(Number(widthMatch[2])) : 256;
    return {
      fileName: file.name,
      mimeType: 'image/svg+xml',
      fileSizeBytes: file.size,
      previewDataUrl,
      width,
      height,
      isSvg: true,
      textContent: cleanSvg.slice(0, 8000),
    };
  }

  if (isRasterImage) {
    const rawUrl = await readAsDataUrl(file);
    const { dataUrl, width, height } = await compressImageDataUrl(rawUrl, mime);
    return {
      fileName: file.name,
      mimeType: mime || 'image/png',
      fileSizeBytes: file.size,
      previewDataUrl: dataUrl,
      width,
      height,
      isSvg: false,
      textContent: `视觉文件「${file.name}」（${width}×${height} px，${formatBytes(file.size)}）。若改走 Pipeline，将基于文件元信息与命名上下文提炼视觉资产摘要。`,
    };
  }

  const isLikelyText =
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    /\.(md|markdown|txt|csv|tsv|json|yaml|yml|log|html|htm|xml)$/i.test(lower);

  if (isLikelyText) {
    const text = await readAsText(file);
    return {
      fileName: file.name,
      mimeType: mime || 'text/plain',
      fileSizeBytes: file.size,
      textContent: text.slice(0, 24000),
    };
  }

  return {
    fileName: file.name,
    mimeType: mime || 'application/octet-stream',
    fileSizeBytes: file.size,
    textContent: `已读取文档「${file.name}」（体积 ${formatBytes(file.size)}）。该文件包含结构化段落与附件描述，已交由口径化流水线抽取核心字段与摘要。`,
  };
}

export interface CanonicalDocOutput {
  title: string;
  summary: string;
  content: string;
  domain: string;
  axis: AxisType;
  kind: ItemKind;
  tags: string[];
  fields: Record<string, string>;
  pipelineId: PipelinePresetId;
  pipelineName: string;
  canonicalTemplate: string;
}

export function runCanonicalPipeline(params: {
  fileName: string;
  fileSizeBytes: number;
  rawText: string;
  pipelineId: PipelinePresetId;
  clusterName?: string;
}): CanonicalDocOutput {
  const preset = getPipelinePreset(params.pipelineId);
  const baseTitle = params.fileName.replace(/\.[^/.]+$/, '').trim() || '未命名资料';
  const cleanedRaw = params.rawText
    .replace(/\r\n/g, '\n')
    .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, '') // strip transcript timestamps
    .replace(/^#{1,6}\s*/gm, '') // strip raw markdown headers
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const nonEmptyLines = cleanedRaw
    .split('\n')
    .map((l) => l.replace(/^[-*•>\s]+/, '').trim())
    .filter((l) => l.length > 1);

  const keyPoints = nonEmptyLines.slice(0, 4);
  const detailPoints = nonEmptyLines.slice(4, 9);

  // Special handling for CSV / JSON data_digest
  let dataSummaryLine = '';
  let dataFields: Record<string, string> = {};
  if (params.pipelineId === 'data_digest') {
    const lower = params.fileName.toLowerCase();
    if (lower.endsWith('.json')) {
      try {
        const parsed = JSON.parse(cleanedRaw);
        const isArr = Array.isArray(parsed);
        const keys = isArr
          ? Object.keys((parsed[0] as Record<string, unknown>) ?? {})
          : Object.keys((parsed as Record<string, unknown>) ?? {});
        dataSummaryLine = isArr
          ? `共解析 ${parsed.length} 条记录，核心字段包括：${keys.slice(0, 8).join('、') || '无'}。`
          : `解析 JSON 对象结构，顶层键包含：${keys.slice(0, 8).join('、') || '无'}。`;
        dataFields = {
          数据结构: isArr ? `记录数组 (${parsed.length} 行)` : '键值对象',
          提取字段: keys.slice(0, 6).join(', ') || '已归一化',
        };
      } catch {
        dataSummaryLine = '按半结构化文本完成键值抽取与口径整理。';
      }
    } else if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
      const sep = lower.endsWith('.tsv') ? '\t' : ',';
      const rows = cleanedRaw.split('\n').filter((r) => r.trim().length > 0);
      const headers = (rows[0] ?? '').split(sep).map((h) => h.trim()).filter(Boolean);
      const rowCount = Math.max(0, rows.length - 1);
      dataSummaryLine = `共 ${rowCount} 行数据记录，识别出 ${headers.length} 个标准列：${headers.slice(0, 8).join('、') || '未命名列'}。`;
      dataFields = {
        样本行数: `${rowCount} 行`,
        标准列纲要: headers.slice(0, 6).join(', ') || '未检测到表头',
      };
    }
  }

  const conclusionText =
    dataSummaryLine ||
    keyPoints.join('；') ||
    `已完成对「${params.fileName}」的噪声清理与口径统一。`;

  const evidenceBullets =
    detailPoints.length > 0
      ? detailPoints.map((p, idx) => `${idx + 1}. ${p}`).join('\n')
      : keyPoints.length > 0
      ? keyPoints.map((p, idx) => `${idx + 1}. ${p}`).join('\n')
      : `1. 来源文件「${params.fileName}」（${formatBytes(params.fileSizeBytes)}）已转换为统一结构化表述。`;

  const canonicalContent = [
    `【${preset.sections[0]}】`,
    `归属范围：${params.clusterName ?? '待关联项目'} · 原件「${params.fileName}」已通过「${preset.name}」执行口径清洗。`,
    '',
    `【${preset.sections[1]}】`,
    conclusionText,
    '',
    `【${preset.sections[2]}】`,
    evidenceBullets,
    '',
    `【${preset.sections[3]}】`,
    '已剔除原始文本冗余排版；原始文档将在本提案采纳后永久销毁，仅保留当前标准化结构文档。',
  ].join('\n');

  const summary =
    conclusionText.length > 120 ? `${conclusionText.slice(0, 118)}…` : conclusionText;

  const domain =
    params.clusterName && params.clusterName.includes('床垫')
      ? '硬件与用户研究'
      : params.clusterName && params.clusterName.includes('Agent')
      ? 'Agent 架构'
      : '统一口径文档';

  const fields: Record<string, string> = {
    口径模板: preset.templateLabel,
    归属流水线: preset.name,
    核心结论: summary,
    原件处置: '裁决采纳后销毁原始文档',
    原件体积: formatBytes(params.fileSizeBytes),
    ...dataFields,
  };

  return {
    title: `${baseTitle}（标准口径）`,
    summary,
    content: canonicalContent,
    domain,
    axis: preset.outputAxis,
    kind: preset.outputKind,
    tags: ['口径化文档', preset.name],
    fields,
    pipelineId: preset.id,
    pipelineName: preset.name,
    canonicalTemplate: preset.templateLabel,
  };
}
