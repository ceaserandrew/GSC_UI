import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { ActionButton } from '../components/ui/Primitives';
import { gscActions, useGscStore } from '../store/store';

type SectionId = 'model' | 'tags' | 'account' | 'danger';

export const SettingsPage: React.FC = () => {
  const store = useGscStore();
  const [activeSection, setActiveSection] = useState<SectionId>('model');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  return (
    <div className="gsc-page-enter max-w-[960px] space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight">设置</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8">
        {/* 分区导航 */}
        <nav aria-label="设置分区" className="space-y-1">
          {[
            { id: 'model', label: '模型' },
            { id: 'tags', label: '标签' },
            { id: 'account', label: '账户' },
            { id: 'danger', label: '危险区' },
          ].map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id as SectionId)}
              className={`block w-full text-left px-3 h-9 rounded-[8px] text-[13px] cursor-pointer ${
                activeSection === sec.id
                  ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)]'
                  : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/60'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </nav>

        {/* 右侧面板 */}
        <div className="space-y-6">
          {activeSection === 'model' && (
            <section className="rounded-[12px] bg-[var(--gsc-surface)] p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold">模型与密钥状态</h2>
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                  演示模式下不发出真实 API 请求，“已配置”与“已验证”严格区分显示。
                </p>
              </div>

              <dl className="space-y-3 text-[13px]">
                <div className="flex items-center justify-between py-1">
                  <dt className="text-[var(--gsc-ink-muted)]">服务商</dt>
                  <dd className="font-medium">{store.settings.provider}</dd>
                </div>
                <div className="flex items-center justify-between py-1">
                  <dt className="text-[var(--gsc-ink-muted)]">模型名</dt>
                  <dd className="font-mono-tabular text-[12px]">{store.settings.modelName}</dd>
                </div>
                <div className="flex items-center justify-between py-1">
                  <dt className="text-[var(--gsc-ink-muted)]">密钥</dt>
                  <dd className="font-mono-tabular text-[12px]">{store.settings.apiKeyMasked}</dd>
                </div>
                <div className="flex items-center justify-between py-1">
                  <dt className="text-[var(--gsc-ink-muted)]">密钥状态</dt>
                  <dd>
                    {store.settings.keyConfigured && !store.settings.keyVerified ? (
                      <span
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium"
                        style={{ color: 'var(--gsc-amber)' }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: 'var(--gsc-amber)' }}
                          aria-hidden="true"
                        />
                        <span>已配置，未验证</span>
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium"
                        style={{ color: 'var(--gsc-emerald)' }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: 'var(--gsc-emerald)' }}
                          aria-hidden="true"
                        />
                        <span>已配置并已验证</span>
                      </span>
                    )}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--gsc-border)]">
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => gscActions.probeModelConnection(false)}
                >
                  模拟探测失败
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => gscActions.probeModelConnection(true)}
                >
                  验证连接通过
                </ActionButton>
              </div>
            </section>
          )}

          {activeSection === 'tags' && (
            <section className="rounded-[12px] bg-[var(--gsc-surface)] p-6 space-y-4">
              <h2 className="text-[16px] font-semibold">标签体系（定义列表）</h2>
              <dl className="divide-y divide-[var(--gsc-border)]">
                {store.settings.tags.map((t) => (
                  <div key={t.key} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-2">
                    <dt className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                      {t.key}
                    </dt>
                    <dd className="text-[13px] text-[var(--gsc-ink-secondary)]">
                      {t.values.join(' · ')}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {activeSection === 'account' && (
            <section className="rounded-[12px] bg-[var(--gsc-surface)] p-6 space-y-4">
              <h2 className="text-[16px] font-semibold">账户与伴灵</h2>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="acct-name">
                    本地账户名称
                  </label>
                  <input
                    id="acct-name"
                    type="text"
                    value={store.settings.localAccountName}
                    onChange={(e) =>
                      gscActions.updateSettings({ localAccountName: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-[8px] bg-[var(--gsc-canvas)] text-[13px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="comp-name">
                    伴灵名
                  </label>
                  <input
                    id="comp-name"
                    type="text"
                    value={store.settings.companionName}
                    onChange={(e) =>
                      gscActions.updateSettings({ companionName: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-[8px] bg-[var(--gsc-canvas)] text-[13px]"
                  />
                </div>
              </div>
            </section>
          )}

          {activeSection === 'danger' && (
            <section className="rounded-[12px] bg-[var(--gsc-crimson-soft)] p-6 space-y-4">
              <div className="flex items-center gap-2 text-[var(--gsc-crimson)]">
                <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                <h2 className="text-[16px] font-semibold">危险区</h2>
              </div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                清空本地工作台数据将移除所有项目、条目与提案（可用于验证全站空态表现）。之后可随时点击“恢复演示数据”。
              </p>

              <div className="flex flex-wrap gap-2">
                <ActionButton
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmClearOpen(true)}
                >
                  清空全部数据
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => gscActions.resetDemoData()}
                >
                  恢复演示默认数据
                </ActionButton>
              </div>

              {confirmClearOpen && (
                <div className="rounded-[12px] bg-[var(--gsc-canvas)] p-4 space-y-3 border border-[var(--gsc-crimson)]/40">
                  <div className="text-[13px] font-medium">
                    二次确认：请输入 <span className="font-mono-tabular font-semibold">GSC</span> 以清空全部本地数据
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="输入 GSC"
                      className="h-9 px-3 rounded-[8px] bg-[var(--gsc-surface)] text-[13px]"
                    />
                    <ActionButton
                      variant="danger"
                      size="sm"
                      disabled={confirmText.trim() !== 'GSC'}
                      onClick={() => {
                        gscActions.clearAllData();
                        setConfirmClearOpen(false);
                        setConfirmText('');
                      }}
                    >
                      立即清空
                    </ActionButton>
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setConfirmClearOpen(false);
                        setConfirmText('');
                      }}
                    >
                      放弃
                    </ActionButton>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
