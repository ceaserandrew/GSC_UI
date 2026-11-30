import React from 'react';
import { GSCLogo } from '../components/brand/BrandAssets';
import { ActionButton } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';

export const LoginPage: React.FC = () => {
  const store = useGscStore();
  const ceaser = store.users[0];

  return (
    <div className="gsc-page-enter min-h-screen flex items-center justify-center bg-[var(--gsc-canvas)] px-4">
      <div className="w-full max-w-[380px] rounded-[12px] bg-[var(--gsc-surface)] p-8 space-y-6">
        <GSCLogo height={24} />

        <div className="space-y-1.5">
          <h1 className="text-[20px] font-semibold text-[var(--gsc-ink-primary)]">
            本地账户
          </h1>
          <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
            数据只在这台机器上。
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-[12px] bg-[var(--gsc-canvas)] p-3.5">
          <span
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-medium text-white"
            style={{ backgroundColor: ceaser?.color ?? '#111111' }}
          >
            {ceaser?.initial ?? 'C'}
          </span>
          <div className="min-w-0">
            <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
              {ceaser?.name ?? 'Ceaser'}
            </div>
            <div className="text-[12px] text-[var(--gsc-ink-muted)]">
              本地所有者 · 伴灵 {store.settings.companionName}
            </div>
          </div>
        </div>

        <ActionButton
          variant="primary"
          className="w-full"
          onClick={() => {
            gscActions.loginLocal(ceaser?.id ?? 'user_ceaser');
            navigate('/');
          }}
        >
          进入本地工作台
        </ActionButton>
      </div>
    </div>
  );
};
