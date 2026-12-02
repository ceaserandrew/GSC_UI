import React from 'react';
import docsArtwork from '../assets/images/docs_governance_arch_1796205014124.jpg';
import { GSCLogo, GammaSpirit, TauSpirit } from '../components/brand/BrandAssets';
import { CfCornerTicks, CfFramedArtwork } from '../components/brand/CloudflareArt';
import { ActionButton } from '../components/ui/Primitives';
import { navigate } from '../router';
import { useGscStore } from '../store/store';

export const DocsPage: React.FC = () => {
  const store = useGscStore();
  const pendingCount = store.proposals.filter((p) => p.status === 'pending').length;

  const probeLabel =
    store.settings.probeStatus === 'verified'
      ? '已验证'
      : store.settings.probeStatus === 'probing'
      ? '探测中'
      : store.settings.probeStatus === 'failed'
      ? '连接受阻'
      : '已配置未探测';

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <article className="gsc-page-enter max-w-[780px] space-y-8 pb-12">
      <header className="space-y-4 pb-6 border-b border-[var(--gsc-border)]">
        <GSCLogo height={24} />
        <h1 className="text-[28px] font-semibold tracking-tight">
          Global Shared Context（GSC）产品与接口自述
        </h1>
        <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
          本文档同时面向人类协作者与协作 Agent，阐明工作台的数据契约与核心裁决边界。
        </p>

        {/* 实时工作台契约摘要 */}
        <div className="cf-card relative px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <CfCornerTicks />
          <div className="flex flex-wrap items-center gap-3 text-[var(--gsc-ink-secondary)] tabular-nums">
            <span>
              当前引擎：<strong className="text-[var(--gsc-ink-primary)] font-medium">{store.settings.provider}</strong> · {store.settings.modelName}（{probeLabel}）
            </span>
            <span className="text-[var(--gsc-border)]" aria-hidden="true">|</span>
            <span>项目 {store.clusters.length}</span>
            <span>条目 {store.items.length}</span>
            <span className={pendingCount > 0 ? 'text-[var(--gsc-tau)] font-medium' : ''}>
              待裁决提案 {pendingCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'doc-sec-1', label: '1. 定义' },
              { id: 'doc-sec-2', label: '2. 工作流' },
              { id: 'doc-sec-3', label: '3. 接口契约' },
              { id: 'doc-sec-4', label: '4. 伴灵分工' },
            ].map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpTo(sec.id)}
                className="px-2 py-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] shadow-[var(--shadow-btn-secondary)] text-[11px] text-[var(--cf-blue)] hover:bg-[var(--gsc-surface)] hover:border-[var(--cf-blue)] transition-all duration-75 cursor-pointer"
              >
                {sec.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <CfFramedArtwork
        src={docsArtwork}
        alt="GSC 人机共治边界与事实棱镜剖面图"
        caption="BOUNDARY CALIBRATION · PROPOSALS ISOLATED UNTIL HUMAN VERDICT"
        fallbackVariant="adjudication"
        className="aspect-[16/9] max-h-[280px] w-full"
      />

      <section id="doc-sec-1" className="space-y-2.5 scroll-mt-6">
        <h2 className="text-[16px] font-semibold">1. 这是什么</h2>
        <p className="text-[14px] text-[var(--gsc-ink-secondary)] leading-relaxed">
          GSC 将散落在文档、会议对话与表格中的原始材料，组织为“可执行的项目上下文”。它不同于自动摘要型聊天机器人——系统内任何由机器产生的内容，在未经人工显式裁决之前，永远处于“待确认”隔离状态。
        </p>
      </section>

      <section id="doc-sec-2" className="space-y-3 scroll-mt-6">
        <h2 className="text-[16px] font-semibold">2. 怎么用（核心工作流）</h2>
        <ol className="list-decimal pl-5 space-y-2 text-[14px] text-[var(--gsc-ink-secondary)] leading-relaxed">
          <li>
            <strong className="text-[var(--gsc-ink-primary)] font-medium">划定上下文边界：</strong>
            进入任一「项目」三栏详情，左侧勾选框即决定本次推理与对话允许使用哪些材料；勾选一旦改变，中间理解区会提示“上下文已变更”。
          </li>
          <li>
            <strong className="text-[var(--gsc-ink-primary)] font-medium">用能力问题检验准备度：</strong>
            每个项目围绕 3 条核心能力问题（信息 / 轨迹 / 立场）展开。点开问题可随时挂载或撤下支撑材料，覆盖率实时变化。
          </li>
          <li>
            <strong className="text-[var(--gsc-ink-primary)] font-medium">就地裁决机器提案：</strong>
            无论是「概览」下沉区、「操作对话」消息流、「项目」右栏产出区，还是「结构化对象」字段建议，所有机器产出均需通过“采用”或“不用”完成状态迁移。
          </li>
        </ol>
      </section>

      <section id="doc-sec-3" className="space-y-3 scroll-mt-6">
        <h2 className="text-[16px] font-semibold">3. 实体与 Agent 写回约定</h2>
        <div className="cf-panel cf-input-well relative p-4 font-mono-tabular text-[12px] text-[var(--gsc-ink-secondary)] space-y-1.5 overflow-x-auto">
          <CfCornerTicks />
          <div>Item       ::= Raw(document | conversation | file) | Object(concept | decision | hypothesis | cq)</div>
          <div>Cluster    ::= &#123; id, definition, selectedSourceIds[], questions[3], members[], sharedPublic &#125;</div>
          <div>Proposal   ::= &#123; id, type(group|rename|tag|definition), status(pending|accepted|rejected) &#125;</div>
          <div>TraceEvent ::= &#123; id, actorId, narrative, sourceIcon, createdAt &#125;</div>
        </div>
        <p className="text-[13px] text-[var(--gsc-ink-muted)]">
          约束：Agent 仅允许写入 <span className="font-mono-tabular">status = "pending"</span> 的 Proposal 载荷，不允许直接覆写 Item.title、Cluster.definition 或 Cluster.itemIds。
        </p>
      </section>

      <section id="doc-sec-4" className="space-y-3 scroll-mt-6">
        <h2 className="text-[16px] font-semibold">4. 伴灵角色分工</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="cf-card relative p-4 flex items-start gap-3">
            <CfCornerTicks />
            <TauSpirit size={40} className="shrink-0" />
            <div>
              <div className="text-[14px] font-medium">伴灵 {store.settings.companionName}（主）</div>
              <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)]">
                负责引导、空态陪伴、思考态展示与提案发起；伴灵粉只在“正在发生的事”上出现。
              </p>
            </div>
          </div>
          <div className="cf-card relative p-4 flex items-start gap-3">
            <CfCornerTicks />
            <GammaSpirit size={40} className="shrink-0" />
            <div>
              <div className="text-[14px] font-medium">伴灵 Gamma（备）</div>
              <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)]">
                用于在跨文档冲突（如「Agent 架构研究」）或用户画像中提示“另一个视角”。
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="pt-4 border-t border-[var(--gsc-border)] flex gap-3">
        <ActionButton variant="cf-primary" onClick={() => navigate('/clusters/cluster_001')}>
          打开核心项目示例
        </ActionButton>
        <ActionButton variant="outline" onClick={() => navigate('/chat/chat_002')}>
          前往对话裁决演示
        </ActionButton>
      </div>
    </article>
  );
};
