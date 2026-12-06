import React, { useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Globe,
  KeyRound,
  Plus,
  Send,
  Trash2,
  Webhook,
} from 'lucide-react';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { gscActions, useGscStore } from '../../store/store';
import type { ApiScope, WebhookEventType } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';

const API_SCOPES: Array<{ id: ApiScope; label: string }> = [
  { id: 'read', label: '读取 (read)' },
  { id: 'propose', label: '提交提案 (propose)' },
  { id: 'sync', label: '写入草稿 (sync)' },
  { id: 'export', label: '导出护照 (export)' },
];

const WEBHOOK_EVENTS: Array<{ id: WebhookEventType; label: string }> = [
  { id: 'proposal.created', label: 'proposal.created' },
  { id: 'proposal.accepted', label: 'proposal.accepted' },
  { id: 'item.captured', label: 'item.captured' },
  { id: 'cluster.updated', label: 'cluster.updated' },
];

const REST_ENDPOINTS = [
  {
    method: 'GET',
    path: '/v1/clusters',
    desc: '列出当前用户可见的 Cluster 与已回答能力问题数',
  },
  {
    method: 'GET',
    path: '/v1/context/passport?clusterId=cluster_001',
    desc: '获取已裁决共识的便携式 Context Passport',
  },
  {
    method: 'POST',
    path: '/v1/proposals',
    desc: '外部 Agent 提交归组 / 定义 / 画像提案（进入待裁决锁）',
  },
  {
    method: 'POST',
    path: '/v1/items/ingest',
    desc: '通过桌面快捷入口或脚本向全局资料库投递原始片段',
  },
];

export const ApiInterfacesPanel: React.FC = () => {
  const store = useGscStore();
  const gw = store.integrationsGateway;

  const [baseUrlInput, setBaseUrlInput] = useState(gw.restBaseUrl);
  const [copiedCurl, setCopiedCurl] = useState(false);

  // Token creation
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [tokenScopes, setTokenScopes] = useState<ApiScope[]>(['read', 'propose']);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Webhook creation
  const [hookOpen, setHookOpen] = useState(false);
  const [hookName, setHookName] = useState('');
  const [hookUrl, setHookUrl] = useState('');
  const [hookEvents, setHookEvents] = useState<WebhookEventType[]>([
    'proposal.accepted',
  ]);

  const curlSample = `curl -sS "${gw.restBaseUrl}/context/passport?clusterId=cluster_001" \\\n  -H "Authorization: Bearer ${gw.apiTokens[0]?.maskedToken ?? 'gsc_live_your_token'}"`;

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlSample);
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 1600);
      emitTactileToast('已复制 REST API cURL 示例', 'success');
    } catch {
      emitTactileToast('剪贴板受限', 'info');
    }
  };

  const handleCreateToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenName.trim()) {
      emitTactileToast('请输入令牌用途名称', 'info');
      return;
    }
    const { rawSecret } = gscActions.createApiToken(tokenName, tokenScopes);
    setCreatedSecret(rawSecret);
    setTokenName('');
    setTokenOpen(false);
    emitTactileToast('已签发新 API 访问令牌', 'success');
  };

  const handleAddWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hookUrl.trim()) {
      emitTactileToast('请填写 Webhook 接收 URL', 'info');
      return;
    }
    gscActions.addWebhookEndpoint(hookName || '新 Webhook 订阅', hookUrl, hookEvents);
    setHookName('');
    setHookUrl('');
    setHookOpen(false);
    emitTactileToast('已添加 Webhook 订阅', 'success');
  };

  return (
    <div className="space-y-6">
      {/* 1. 第三方生态接口连接器 */}
      <section className="cf-card p-5 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
            <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
              生态接口与双向桥接器
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
            统一管理 Obsidian、GitHub、Raycast 及入站自动化脚本与 GSC 的接口通道。
          </p>
        </div>

        <div className="divide-y divide-[var(--gsc-border)]">
          {gw.connectors.map((conn) => (
            <div
              key={conn.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
            >
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                    {conn.name}
                  </span>
                  <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {conn.protocol}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                  {conn.description}
                </p>
                <div className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                  {conn.endpoint}
                  {conn.lastSyncedAt
                    ? ` · 最近通讯 ${formatRelativeTime(conn.lastSyncedAt)}`
                    : ' · 尚未激活'}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    gscActions.pingConnectorInterface(conn.id);
                    emitTactileToast(`「${conn.name}」接口连通正常`, 'success');
                  }}
                >
                  <Activity className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>测通</span>
                </ActionButton>

                <button
                  type="button"
                  role="switch"
                  aria-checked={conn.enabled}
                  aria-label={`切换 ${conn.name}`}
                  onClick={() => gscActions.toggleConnectorInterface(conn.id)}
                  className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    conn.enabled
                      ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)]'
                      : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      conn.enabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. REST HTTP API 网关与访问令牌 */}
      <section className="cf-card p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
              <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                REST API 接口与访问令牌
              </h2>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              签发作用域受限的 Bearer Token，供外部脚本、Agent 或自动化流程读写上下文。
            </p>
          </div>

          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => setTokenOpen((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>签发新 Token</span>
          </ActionButton>
        </div>

        {/* Base URL & Endpoints */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="REST API Base URL"
                value={baseUrlInput}
                onChange={(e) => setBaseUrlInput(e.target.value)}
                className="cf-input-well flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
              />
              <ActionButton
                size="sm"
                variant="outline"
                onClick={() => {
                  gscActions.updateRestBaseUrl(baseUrlInput);
                  emitTactileToast('已保存 API 网关基址', 'success');
                }}
              >
                保存基址
              </ActionButton>
            </div>

            <div className="cf-panel p-3 space-y-2">
              {REST_ENDPOINTS.map((ep) => (
                <div
                  key={ep.path}
                  className="text-[11.5px] flex items-start gap-2 leading-snug"
                >
                  <span className="font-mono-tabular font-semibold text-[var(--cf-orange)] w-10 shrink-0">
                    {ep.method}
                  </span>
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-[var(--gsc-ink-primary)] truncate">
                      {ep.path}
                    </div>
                    <div className="text-[var(--gsc-ink-muted)]">{ep.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between cf-panel p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                快捷调用示例（cURL）
              </span>
              <ActionButton size="sm" variant="outline" onClick={handleCopyCurl}>
                {copiedCurl ? (
                  <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedCurl ? '已复制' : '复制'}</span>
              </ActionButton>
            </div>
            <pre className="overflow-x-auto text-[11.5px] font-mono-tabular text-[var(--gsc-ink-secondary)] whitespace-pre-wrap leading-relaxed">
              {curlSample}
            </pre>
          </div>
        </div>

        {/* New Token Form */}
        {tokenOpen && (
          <form
            onSubmit={handleCreateToken}
            className="cf-panel p-4 space-y-3 border border-[var(--gsc-border)]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  令牌名称 / 用途
                </label>
                <input
                  type="text"
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                  placeholder="例如：Claude Code 外部工作区接入"
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </div>

              <div className="space-y-1">
                <span className="block text-[11.5px] text-[var(--gsc-ink-muted)]">
                  授权作用域 (Scopes)
                </span>
                <div className="flex flex-wrap items-center gap-3 pt-1.5">
                  {API_SCOPES.map((sc) => (
                    <label
                      key={sc.id}
                      className="inline-flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={tokenScopes.includes(sc.id)}
                        onChange={() =>
                          setTokenScopes((prev) =>
                            prev.includes(sc.id)
                              ? prev.filter((x) => x !== sc.id)
                              : [...prev, sc.id]
                          )
                        }
                        className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                      />
                      <span>{sc.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setTokenOpen(false)}
              >
                取消
              </ActionButton>
              <ActionButton type="submit" size="sm" variant="cf-primary">
                生成令牌
              </ActionButton>
            </div>
          </form>
        )}

        {/* Newly generated one-time secret */}
        {createdSecret && (
          <div className="rounded-[8px] border border-[var(--cf-orange)]/45 bg-[var(--cf-orange)]/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[12px] font-semibold text-[var(--gsc-ink-primary)]">
                请立即复制新签发的密钥（仅完整展示这一次）
              </div>
              <div className="font-mono-tabular text-[12.5px] text-[var(--gsc-ink-secondary)] break-all">
                {createdSecret}
              </div>
            </div>
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(createdSecret).catch(() => {});
                setCopiedSecret(true);
                window.setTimeout(() => setCopiedSecret(false), 1600);
              }}
            >
              {copiedSecret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedSecret ? '已复制' : '复制密钥'}</span>
            </ActionButton>
          </div>
        )}

        {/* Existing Tokens */}
        <div className="divide-y divide-[var(--gsc-border)]">
          {gw.apiTokens.map((tok) => (
            <div
              key={tok.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 text-[13.5px] font-medium text-[var(--gsc-ink-primary)]">
                  <span>{tok.name}</span>
                  <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
                    {tok.maskedToken}
                  </span>
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                  作用域：{tok.scopes.join(' / ')} · 创建于 {formatRelativeTime(tok.createdAt)}
                  {tok.lastUsedAt
                    ? ` · 最近调用 ${formatRelativeTime(tok.lastUsedAt)}`
                    : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => gscActions.toggleApiToken(tok.id)}
                >
                  {tok.enabled ? '暂停' : '启用'}
                </ActionButton>
                <button
                  type="button"
                  onClick={() => {
                    gscActions.revokeApiToken(tok.id);
                    emitTactileToast(`已吊销令牌「${tok.name}」`, 'info');
                  }}
                  aria-label={`吊销 ${tok.name}`}
                  className="p-1.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Outbound Webhooks */}
      <section className="cf-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
              <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                Webhook 事件回调推送
              </h2>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              当人类裁决提案、新增捕获或 Cluster 定义变更时，向外部分发实时 JSON 通知。
            </p>
          </div>

          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => setHookOpen((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>新增 Webhook</span>
          </ActionButton>
        </div>

        {hookOpen && (
          <form
            onSubmit={handleAddWebhook}
            className="cf-panel p-4 space-y-3 border border-[var(--gsc-border)]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  订阅名称
                </label>
                <input
                  type="text"
                  value={hookName}
                  onChange={(e) => setHookName(e.target.value)}
                  placeholder="例如：Slack 架构变更播报"
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  接收 Endpoint URL
                </label>
                <input
                  type="url"
                  value={hookUrl}
                  onChange={(e) => setHookUrl(e.target.value)}
                  placeholder="https://hooks.example.com/gsc"
                  className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">订阅事件：</span>
              {WEBHOOK_EVENTS.map((ev) => (
                <label
                  key={ev.id}
                  className="inline-flex items-center gap-1.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={hookEvents.includes(ev.id)}
                    onChange={() =>
                      setHookEvents((prev) =>
                        prev.includes(ev.id)
                          ? prev.filter((x) => x !== ev.id)
                          : [...prev, ev.id]
                      )
                    }
                    className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                  />
                  <span>{ev.label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setHookOpen(false)}
              >
                取消
              </ActionButton>
              <ActionButton type="submit" size="sm" variant="cf-primary">
                保存 Webhook
              </ActionButton>
            </div>
          </form>
        )}

        <div className="divide-y divide-[var(--gsc-border)]">
          {gw.webhooks.map((wh) => (
            <div
              key={wh.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3"
            >
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  {wh.name}
                </div>
                <div className="font-mono-tabular text-[12px] text-[var(--gsc-ink-secondary)] truncate">
                  {wh.url}
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                  触发事件：{wh.events.join(' · ')}
                  {wh.lastTriggeredAt
                    ? ` · 最近推送 HTTP ${wh.lastStatusCode ?? 200} (${formatRelativeTime(wh.lastTriggeredAt)})`
                    : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    gscActions.testWebhookEndpoint(wh.id);
                    emitTactileToast(`已向「${wh.name}」发送测试负载 (HTTP 200)`, 'success');
                  }}
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>测试推送</span>
                </ActionButton>

                <button
                  type="button"
                  role="switch"
                  aria-checked={wh.enabled}
                  aria-label={`切换 ${wh.name}`}
                  onClick={() => gscActions.toggleWebhookEndpoint(wh.id)}
                  className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    wh.enabled
                      ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)]'
                      : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      wh.enabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => gscActions.removeWebhookEndpoint(wh.id)}
                  aria-label={`删除 ${wh.name}`}
                  className="p-1.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
