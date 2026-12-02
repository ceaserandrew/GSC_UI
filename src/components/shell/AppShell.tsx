import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Clock,
  FileText,
  FolderKanban,
  Filter,
  Layers,
  MessageSquare,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  UserCircle2,
  Wand2,
} from 'lucide-react';
import { GSCLogo } from '../brand/BrandAssets';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';

interface AppShellProps {
  currentPath: string;
  currentBase: string;
  breadcrumb: string[];
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  fullBleed?: boolean;
}

const NAV_GROUPS = [
  {
    label: '工作台',
    items: [
      { to: '/', base: '/', label: '开始', icon: Compass },
      { to: '/overview', base: '/overview', label: '概览', icon: Layers },
      { to: '/recent', base: '/recent', label: '最近', icon: Clock },
      { to: '/chat', base: '/chat', label: '对话', icon: MessageSquare },
    ],
  },
  {
    label: '信息库',
    items: [
      { to: '/clusters', base: '/clusters', label: '项目', icon: FolderKanban },
      { to: '/raw', base: '/raw', label: '原始材料', icon: FileText },
      { to: '/objects', base: '/objects', label: '结构化对象', icon: Sparkles },
      { to: '/contexts', base: '/contexts', label: '上下文集合', icon: Filter },
      { to: '/lightup', base: '/lightup', label: '手动点亮', icon: Wand2 },
    ],
  },
  {
    label: '系统与画像',
    items: [
      { to: '/user', base: '/user', label: '用户画像', icon: UserCircle2 },
      { to: '/sync', base: '/sync', label: '同步与导出', icon: RefreshCw },
      { to: '/settings', base: '/settings', label: '设置', icon: Settings },
      { to: '/docs', base: '/docs', label: '产品自述', icon: BookOpen },
    ],
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  currentBase,
  breadcrumb,
  headerRight,
  children,
  fullBleed = false,
}) => {
  const store = useGscStore();
  const pendingCount = store.proposals.filter((p) => p.status === 'pending').length;
  const mainRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 16);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)]">
      {/* 左侧导航栏（保留全部 13 个核心导航入口） */}
      <aside className="flex w-[216px] shrink-0 flex-col justify-between border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-3.5 shadow-[1px_0_0_rgba(15,23,42,0.02)]">
        <div className="space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between px-2 pb-1">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center py-1 text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="回到开始页"
            >
              <GSCLogo height={20} />
            </button>
          </div>

          <nav aria-label="主导航" className="space-y-4">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <div className="px-2 pb-1.5 text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                  {group.label}
                </div>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.base === '/'
                        ? currentBase === '/'
                        : currentBase === item.base;
                    return (
                      <li key={item.to}>
                        <button
                          type="button"
                          onClick={() => navigate(item.to)}
                          className={`relative flex w-full items-center justify-between rounded-[6px] px-2.5 h-8 text-[13px] transition-all duration-75 cursor-pointer border ${
                            active
                              ? 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] shadow-[var(--gsc-rim-top)] font-medium text-[var(--gsc-ink-primary)]'
                              : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active ? 'text-[var(--cf-orange)]' : 'text-[var(--gsc-ink-muted)]'
                              }`}
                              strokeWidth={1.6}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.base === '/overview' && pendingCount > 0 && (
                            <span
                              className="text-[11px] font-semibold text-[var(--gsc-tau)] tabular-nums"
                              title={`${pendingCount} 条待裁决建议`}
                            >
                              {pendingCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* 底部入口快捷 & 主题切换 */}
        <div className="pt-3 border-t border-[var(--gsc-border)] space-y-1.5">
          <div className="flex items-center justify-between px-1.5 py-1 rounded-[6px] hover:bg-[var(--gsc-surface-muted)]/70 transition-colors duration-75">
            <button
              type="button"
              onClick={() => navigate('/settings/account')}
              title="打开设置（账户与伴灵）"
              aria-label="打开设置（账户与伴灵）"
              className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer truncate"
            >
              <span
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                style={{ backgroundColor: currentUser?.color ?? '#0F172A' }}
              >
                {currentUser?.initial ?? 'C'}
              </span>
              <span className="truncate font-medium text-[var(--gsc-ink-primary)]">
                {currentUser?.name ?? 'Ceaser'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => gscActions.toggleTheme()}
              className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] hover:shadow-[var(--shadow-btn-secondary)] transition-all duration-75 cursor-pointer"
              title={store.settings.theme === 'light' ? '切换深色模式' : '切换浅色模式'}
              aria-label="切换明暗主题"
            >
              {store.settings.theme === 'light' ? (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
            </button>
          </div>
          <div className="flex items-center gap-2.5 px-2 pt-0.5 text-[11px] text-[var(--gsc-ink-muted)]">
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="hover:text-[var(--cf-blue)] transition-colors duration-75 cursor-pointer"
            >
              重走引导
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => gscActions.resetDemoData()}
              className="hover:text-[var(--cf-blue)] transition-colors duration-75 cursor-pointer"
            >
              重置演示
            </button>
          </div>
        </div>
      </aside>

      {/* 右侧主区：48px 磨砂玻璃细框顶栏 + 视图画布 */}
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
        <header
          className={`cf-glass-bar sticky top-0 z-20 flex shrink-0 items-center justify-between gap-8 border-b border-[var(--gsc-border)] px-6 transition-all duration-100 ${
            scrolled ? 'h-11 shadow-[0_2px_6px_rgba(15,23,42,0.05)]' : 'h-12'
          }`}
        >
          <nav aria-label="面包屑" className="flex items-center gap-2 text-[13px] min-w-0">
            {breadcrumb.map((crumb, idx) => {
              const isLast = idx === breadcrumb.length - 1;
              return (
                <React.Fragment key={`${crumb}-${idx}`}>
                  {idx > 0 && (
                    <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">
                      /
                    </span>
                  )}
                  <span
                    className={`truncate ${
                      isLast
                        ? 'font-semibold text-[var(--gsc-ink-primary)]'
                        : 'text-[var(--gsc-ink-muted)]'
                    }`}
                  >
                    {crumb}
                  </span>
                </React.Fragment>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {headerRight}
          </div>
        </header>

        <main
          ref={mainRef}
          className={`flex-1 overflow-y-auto bg-[var(--gsc-canvas)] ${fullBleed ? '' : 'px-6 py-6'}`}
        >
          {children}
        </main>
      </div>
    </div>
  );
};
