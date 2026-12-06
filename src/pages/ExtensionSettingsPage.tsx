import React from 'react';
import { GSCLogo } from '../components/brand/BrandAssets';
import { ExtensionSettingsView } from '../components/extension/ExtensionSettingsView';
import { ActionButton, TactileToastHost } from '../components/ui/Primitives';
import { navigate } from '../router';

export const ExtensionSettingsPage: React.FC = () => {
  return (
    <div className="gsc-ext-ambient flex min-h-screen w-full flex-col bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)]">
      {/* 严格遵守 3-Zone Top Bar Contract */}
      <header className="cf-glass-bar sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-8 border-b border-[var(--gsc-border)] px-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center text-[var(--gsc-ink-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="GSC 首页"
        >
          <GSCLogo height={20} />
        </button>

        <nav
          aria-label="主应用快捷切换"
          className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--gsc-ink-secondary)]"
        >
          <button
            type="button"
            onClick={() => navigate('/extension')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            浏览器拓展
          </button>
          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            工作台概览
          </button>
          <button
            type="button"
            onClick={() => navigate('/raw')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            原始材料
          </button>
          <button
            type="button"
            onClick={() => navigate('/clusters')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cluster
          </button>
        </nav>

        <div className="shrink-0">
          <ActionButton
            variant="cf-primary"
            size="sm"
            onClick={() => navigate('/extension')}
          >
            返回 Side Panel 原型
          </ActionButton>
        </div>
      </header>

      <main className="flex-1 px-6 py-8 md:px-10">
        <ExtensionSettingsView />
      </main>

      <TactileToastHost />
    </div>
  );
};
