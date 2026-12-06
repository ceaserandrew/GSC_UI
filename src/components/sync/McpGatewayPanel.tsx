import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Lock,
  Plus,
  Server,
  Trash2,
} from 'lucide-react';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { gscActions, useGscStore } from '../../store/store';
import type { McpServerConfig, McpToolName } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';

const MCP_TOOLS: Array<{ id: McpToolName; label: string; desc: string }> = [
  { id: 'search_context', label: 'search_context', desc: '语义与关键词检索已勾选材料' },
  { id: 'read_cluster', label: 'read_cluster', desc: '读取 Cluster 定义与能力问题' },
  { id: 'submit_proposal', label: 'submit_proposal', desc: '提交待裁决提案（不直接写回）' },
  { id: 'read_personal_model', label: 'read_personal_model', desc: '读取已授权的个人模型断言' },
  { id: 'export_passport', label: 'export_passport', desc: '导出便携式 Context Passport' },
];

const CLIENT_LABELS: Record<McpServerConfig['clientTarget'], string> = {
  claude_desktop: 'Claude Desktop',
  cursor: 'Cursor IDE',
  claude_code: 'Claude Code',
  codex: 'OpenAI Codex',
  custom: '自定义 MCP 客户端',
};

const TRANSPORT_LABELS: Record<McpServerConfig['transport'], string> = {
  stdio: 'Stdio 本地进程',
  streamable_http: 'Streamable HTTP',
  sse: 'SSE 远程流',
};

export const McpGatewayPanel: React.FC = () => {
  const store = useGscStore();
  const servers = store.integrationsGateway.mcpServers;

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [clientTarget, setClientTarget] =
    useState<McpServerConfig['clientTarget']>('claude_code');
  const [transport, setTransport] =
    useState<McpServerConfig['transport']>('stdio');
  const [endpoint, setEndpoint] = useState(
    'npx -y @gsc/mcp-server --workspace default'
  );
  const [selectedConfigId, setSelectedConfigId] = useState<string>(
    servers[0]?.id ?? ''
  );
  const [copiedConfig, setCopiedConfig] = useState(false);

  const activeConfigServer = useMemo(
    () => servers.find((s) => s.id === selectedConfigId) ?? servers[0],
    [servers, selectedConfigId]
  );

  const generatedSnippet = useMemo(() => {
    if (!activeConfigServer) return '{}';
    if (activeConfigServer.transport === 'stdio') {
      const parts = activeConfigServer.endpoint.trim().split(/\s+/);
      const command = parts[0] || 'npx';
      const args = parts.slice(1);
      return JSON.stringify(
        {
          mcpServers: {
            gsc: {
              command,
              args,
              env: {
                GSC_PROPOSAL_LOCK: activeConfigServer.readOnlyMode ? 'strict' : 'standard',
                GSC_ALLOWED_TOOLS: activeConfigServer.allowedTools.join(','),
              },
            },
          },
        },
        null,
        2
      );
    }
    return JSON.stringify(
      {
        mcpServers: {
          gsc: {
            transport: activeConfigServer.transport,
            url: activeConfigServer.endpoint,
            headers: {
              Authorization: 'Bearer gsc_live_••••••••',
              'X-GSC-Proposal-Lock': activeConfigServer.readOnlyMode ? 'strict' : 'standard',
            },
          },
        },
      },
      null,
      2
    );
  }, [activeConfigServer]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    gscActions.addMcpServer({
      name: name || `${CLIENT_LABELS[clientTarget]} MCP`,
      clientTarget,
      transport,
      endpoint,
    });
    setName('');
    setAdding(false);
    emitTactileToast('已新增 MCP 服务配置', 'success');
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(generatedSnippet);
      setCopiedConfig(true);
      window.setTimeout(() => setCopiedConfig(false), 1600);
      emitTactileToast('已复制 MCP 客户端配置 JSON', 'success');
    } catch {
      emitTactileToast('剪贴板受限，请手动选择复制', 'info');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <div className="cf-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
            <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
              MCP（Model Context Protocol）服务管理
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
            为 Claude Code、Cursor、Claude Desktop 与 Codex 暴露受控的上下文读取与提案提交端点；开启状态锁后，外部 Agent 无法静默覆写已确认事实。
          </p>
        </div>

        <ActionButton
          size="sm"
          variant="cf-primary"
          onClick={() => setAdding((v) => !v)}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
          <span>新增 MCP 端点</span>
        </ActionButton>
      </div>

      {/* Add Server Form */}
      {adding && (
        <form onSubmit={handleAdd} className="cf-card p-5 space-y-4">
          <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
            注册新 MCP 接入端点
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                服务名称
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：Claude Code 本地仓库桥接"
                className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                目标客户端
              </label>
              <select
                value={clientTarget}
                onChange={(e) =>
                  setClientTarget(e.target.value as McpServerConfig['clientTarget'])
                }
                className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
              >
                {Object.entries(CLIENT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                传输协议
              </label>
              <select
                value={transport}
                onChange={(e) => {
                  const next = e.target.value as McpServerConfig['transport'];
                  setTransport(next);
                  setEndpoint(
                    next === 'stdio'
                      ? 'npx -y @gsc/mcp-server --workspace default'
                      : next === 'streamable_http'
                      ? 'http://127.0.0.1:3840/mcp'
                      : 'https://gateway.gsc.local/mcp/sse'
                  );
                }}
                className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
              >
                {Object.entries(TRANSPORT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11.5px] text-[var(--gsc-ink-muted)]">
              启动命令或端点 URL
            </label>
            <input
              type="text"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setAdding(false)}
            >
              取消
            </ActionButton>
            <ActionButton type="submit" size="sm" variant="cf-primary">
              保存端点
            </ActionButton>
          </div>
        </form>
      )}

      {/* Server Cards */}
      <div className="space-y-4">
        {servers.map((srv) => (
          <section key={srv.id} className="cf-card p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                    {srv.name}
                  </h3>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {CLIENT_LABELS[srv.clientTarget]} · {TRANSPORT_LABELS[srv.transport]}
                  </span>
                </div>
                <div className="font-mono-tabular text-[12px] text-[var(--gsc-ink-secondary)] break-all">
                  {srv.endpoint}
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {srv.enabled ? '运行中' : '已停用'}
                  {' · '}
                  {srv.readOnlyMode ? '提案状态锁已启用（只读 + 提交提案）' : '标准写回'}
                  {srv.pingLatencyMs !== undefined && srv.lastPingAt
                    ? ` · 握手 ${srv.pingLatencyMs}ms (${formatRelativeTime(srv.lastPingAt)})`
                    : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const ms = gscActions.pingMcpServer(srv.id);
                    setSelectedConfigId(srv.id);
                    emitTactileToast(`MCP 握手通过 · ${ms}ms`, 'success');
                  }}
                >
                  <Activity className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>测试握手</span>
                </ActionButton>

                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedConfigId(srv.id)}
                >
                  生成配置
                </ActionButton>

                <button
                  type="button"
                  role="switch"
                  aria-checked={srv.enabled}
                  aria-label={`切换 ${srv.name}`}
                  onClick={() => gscActions.toggleMcpServer(srv.id)}
                  className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    srv.enabled
                      ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)]'
                      : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      srv.enabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>

                {servers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => gscActions.removeMcpServer(srv.id)}
                    aria-label={`移除 ${srv.name}`}
                    className="p-1.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                )}
              </div>
            </div>

            {/* Tool Permissions & Safety Lock */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 border-t border-[var(--gsc-border)] pt-3.5">
              <div className="md:col-span-8 space-y-2">
                <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                  授权暴露的 MCP Tools（{srv.allowedTools.length} / {MCP_TOOLS.length}）
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {MCP_TOOLS.map((tool) => {
                    const checked = srv.allowedTools.includes(tool.id);
                    return (
                      <label
                        key={tool.id}
                        className="flex items-start gap-2 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-2.5 py-2 cursor-pointer hover:border-[var(--gsc-border-strong)] transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => gscActions.toggleMcpTool(srv.id, tool.id)}
                          className="mt-0.5 h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                        />
                        <span className="min-w-0">
                          <span className="block font-mono-tabular text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                            {tool.label}
                          </span>
                          <span className="block text-[11px] text-[var(--gsc-ink-muted)]">
                            {tool.desc}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-4 space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                    上下文边界限制
                  </div>
                  <select
                    aria-label={`${srv.name} 上下文范围`}
                    value={srv.scopedClusterIds[0] ?? 'all'}
                    onChange={(e) => {
                      const val = e.target.value;
                      gscActions.updateMcpServer(srv.id, {
                        scopedClusterIds: val === 'all' ? [] : [val],
                      });
                    }}
                    className="cf-input-well w-full h-9 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                  >
                    <option value="all">全部授权 Cluster（{store.clusters.length}）</option>
                    {store.clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        仅限 {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start justify-between gap-2.5 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 p-2.5 cursor-pointer">
                  <span className="space-y-0.5">
                    <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                      <Lock className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.8} />
                      <span>强制状态锁模式</span>
                    </span>
                    <span className="block text-[11px] text-[var(--gsc-ink-muted)]">
                      外部写操作强制进入待裁决队列
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={srv.readOnlyMode}
                    onChange={() =>
                      gscActions.updateMcpServer(srv.id, {
                        readOnlyMode: !srv.readOnlyMode,
                      })
                    }
                    className="mt-0.5 h-4 w-4 accent-[var(--cf-orange)] cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* Generated Client Snippet */}
      {activeConfigServer && (
        <section className="cf-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                客户端配置片段 · {activeConfigServer.name}
              </h3>
              <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                可直接粘贴至 claude_desktop_config.json、.cursor/mcp.json 或 Claude Code MCP 配置。
              </p>
            </div>
            <ActionButton size="sm" variant="outline" onClick={handleCopySnippet}>
              {copiedConfig ? (
                <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedConfig ? '已复制' : '复制配置 JSON'}</span>
            </ActionButton>
          </div>

          <pre className="cf-panel cf-input-well overflow-x-auto p-4 text-[12px] font-mono-tabular text-[var(--gsc-ink-secondary)] leading-relaxed">
            {generatedSnippet}
          </pre>
        </section>
      )}
    </div>
  );
};
