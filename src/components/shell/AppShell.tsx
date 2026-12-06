import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Clock,
  FilePlus2,
  FileText,
  FolderKanban,
  Layers,
  MessageSquare,
  Moon,
  PanelRight,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import { GSCLogo } from '../brand/BrandAssets';
import { GlobalAddMaterialModal } from '../materials/GlobalAddMaterialModal';
import { TactileToastHost, useInertialScroll } from '../ui/Primitives';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import { getLocaleStrings } from '../../i18n/locale';

interface AppShellProps {
  currentPath: string;
  currentBase: string;
  currentParamId?: string;
  breadcrumb: string[];
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  fullBleed?: boolean;
}

const KNOWLEDGE_BASES = new Set(['/knowledge', '/objects', '/contexts', '/lightup']);
const SETTINGS_BASES = new Set(['/settings', '/models', '/docs']);

export const AppShell: React.FC<AppShellProps> = ({
  currentBase,
  currentParamId,
  breadcrumb,
  headerRight,
  children,
  fullBleed = false,
}) => {
  const store = useGscStore();
  const t = getLocaleStrings(store.settings.language);
  const pendingCount = store.proposals.filter((p) => p.status === 'pending').length;

  const WORKSPACE_ITEMS = useMemo(
    () => [
      { to: '/', base: '/', label: t.nav.start, icon: Compass },
      { to: '/overview', base: '/overview', label: t.nav.overview, icon: Layers },
      { to: '/recent', base: '/recent', label: t.nav.recent, icon: Clock },
    ],
    [t]
  );

  const LIBRARY_ITEMS = useMemo(
    () => [
      { to: '/clusters', base: '/clusters', label: t.nav.clusters, icon: FolderKanban },
      { to: '/raw', base: '/raw', label: t.nav.raw, icon: FileText },
      { to: '/knowledge', base: '/knowledge', label: t.nav.knowledge, icon: Sparkles },
    ],
    [t]
  );

  const SYSTEM_ITEMS = useMemo(
    () => [
      { to: '/user', base: '/user', label: t.nav.profile, icon: UserCircle2 },
      { to: '/sync', base: '/sync', label: t.nav.sync, icon: RefreshCw },
      { to: '/extension', base: '/extension', label: t.nav.extension, icon: PanelRight },
    ],
    [t]
  );
  const mainRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [scrolled, setScrolled] = useState(false);
  const [navIndicator, setNavIndicator] = useState<{
    top: number;
    height: number;
    ready: boolean;
  }>({ top: 0, height: 32, ready: false });

  useInertialScroll(mainRef, { axis: 'y', damping: 5.0 });

  // 按最新更新排序展示最近 5 条对话（模仿主流 AI 产品侧边栏）
  const recentChats = useMemo(
    () =>
      [...store.chats]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5),
    [store.chats]
  );

  // 解析当前活动导航键，保证阻尼滑动高亮座精准追踪
  const activeNavKey = useMemo(() => {
    if (KNOWLEDGE_BASES.has(currentBase)) return '/knowledge';
    if (currentBase === '/chat') {
      const targetId = currentParamId ?? recentChats[0]?.id;
      if (targetId && recentChats.some((c) => c.id === targetId)) {
        return `chat:${targetId}`;
      }
      return '/chat';
    }
    return currentBase;
  }, [currentBase, currentParamId, recentChats]);

  const measureNavIndicator = useCallback(() => {
    const navEl = navRef.current;
    const activeBtn = navBtnRefs.current[activeNavKey];
    if (!navEl || !activeBtn) {
      setNavIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const navRect = navEl.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    setNavIndicator({
      top: btnRect.top - navRect.top,
      height: btnRect.height,
      ready: true,
    });
  }, [activeNavKey]);

  useLayoutEffect(() => {
    measureNavIndicator();
  }, [measureNavIndicator, recentChats.length]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureNavIndicator());
    ro.observe(navEl);
    return () => ro.disconnect();
  }, [measureNavIndicator]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 16);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const isInSettings = SETTINGS_BASES.has(currentBase);

  const handleNewChat = () => {
    const newId = gscActions.createBlankChatSession();
    navigate(`/chat/${newId}`);
  };

  const handleDeleteSidebarChat = (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    const isViewing = currentBase === '/chat' && currentParamId === chatId;
    gscActions.deleteChatSession(chatId);
    if (isViewing) {
      const next = store.chats.find((c) => c.id !== chatId);
      navigate(next ? `/chat/${next.id}` : '/chat');
    }
  };

  const renderNavItem = (item: {
    to: string;
    base: string;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }) => {
    const Icon = item.icon;
    const active = activeNavKey === item.base;
    return (
      <li key={item.to}>
        <button
          ref={(node) => {
            navBtnRefs.current[item.base] = node;
          }}
          type="button"
          onClick={() => navigate(item.to)}
          className={`cf-keycap relative z-10 flex w-full items-center justify-between rounded-[6px] px-2.5 h-8 text-[13px] cursor-pointer border border-transparent transition-colors duration-200 ${
            active
              ? 'font-medium text-[var(--gsc-ink-primary)]'
              : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/45 hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          <span className="flex items-center gap-2.5 truncate">
            <Icon
              className={`h-4 w-4 shrink-0 transition-colors duration-200 ${
                active ? 'text-[var(--cf-orange)]' : 'text-[var(--gsc-ink-muted)]'
              }`}
              strokeWidth={1.6}
            />
            <span className="truncate">{item.label}</span>
          </span>
          {item.base === '/overview' && store.settings.sidebarPendingBadge && pendingCount > 0 && (
            <span
              className="text-[11px] font-semibold font-mono-tabular text-[var(--gsc-tau)]"
              title={`${pendingCount} 条待裁决建议`}
            >
              {pendingCount}
            </span>
          )}
        </button>
      </li>
    );
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)]">
      {/* 左侧导航栏（主流对话历史区 + Cluster/知识台收敛 + 设置收至左下角） */}
      <aside className="flex w-[224px] shrink-0 flex-col justify-between border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-3.5 shadow-[1px_0_0_rgba(15,23,42,0.02)]">
        <div className="space-y-3.5 overflow-y-auto pr-0.5">
          <div className="flex items-center justify-between px-2 pb-0.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center py-1 text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label={t.nav.start}
            >
              <GSCLogo height={20} />
            </button>
          </div>

          <div className="px-0.5">
            <button
              type="button"
              onClick={() => gscActions.openAddMaterialModal()}
              className="cf-keycap cf-keycap-secondary flex w-full items-center justify-center gap-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 h-8 text-[12.5px] font-medium text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] hover:bg-[var(--cf-orange-soft)] cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" strokeWidth={1.7} />
              <span>{t.nav.addMaterial}</span>
            </button>
          </div>

          <nav ref={navRef} aria-label="主导航" className="relative space-y-4">
            {navIndicator.ready && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 top-0 rounded-[6px] bg-[var(--cf-orange)]/16 transition-[transform,height] duration-[620ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform"
                  style={{
                    height: `${navIndicator.height}px`,
                    transform: `translate3d(0, ${navIndicator.top}px, 0)`,
                  }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 top-0 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] shadow-[var(--gsc-rim-top)] transition-[transform,height] duration-[440ms] [transition-timing-function:var(--ease-glide)] will-change-transform"
                  style={{
                    height: `${navIndicator.height}px`,
                    transform: `translate3d(0, ${navIndicator.top}px, 0)`,
                  }}
                />
              </>
            )}

            {/* 1. 工作台 */}
            <div>
              <div className="px-2 pb-1 text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                {t.nav.workspace}
              </div>
              <ul className="space-y-0.5">
                {WORKSPACE_ITEMS.map(renderNavItem)}
              </ul>
            </div>

            {/* 2. 主流产品对话独立区块：+ 新对话 + 最近 4-5 条会话 */}
            <div className="pt-1 border-t border-[var(--gsc-border)]/70">
              <div className="flex items-center justify-between px-2 pb-1.5 pt-2">
                <span className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                  {t.nav.chat}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/chat')}
                  className="text-[11px] text-[var(--gsc-ink-muted)] hover:text-[var(--cf-blue)] transition-colors duration-100 cursor-pointer"
                >
                  {t.nav.allChats}
                </button>
              </div>

              <div className="px-0.5 pb-1.5">
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="cf-keycap cf-keycap-secondary flex w-full items-center gap-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 h-8 text-[12.5px] font-medium text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] hover:text-[var(--cf-orange)] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
                  <span>{t.nav.newChat}</span>
                </button>
              </div>

              {recentChats.length === 0 ? (
                <div className="px-2.5 py-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {t.nav.noChats}
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {recentChats.map((chat) => {
                    const key = `chat:${chat.id}`;
                    const active = activeNavKey === key;
                    const hasAttention =
                      chat.status === 'awaiting_verdict' ||
                      chat.status === 'streaming' ||
                      chat.status === 'thinking';
                    return (
                      <li key={chat.id} className="group relative">
                        <button
                          ref={(node) => {
                            navBtnRefs.current[key] = node;
                          }}
                          type="button"
                          onClick={() => navigate(`/chat/${chat.id}`)}
                          title={chat.title}
                          className={`cf-keycap relative z-10 flex w-full items-center justify-between gap-2 rounded-[6px] pl-2.5 pr-7 h-8 text-[12.5px] cursor-pointer border border-transparent transition-colors duration-200 ${
                            active
                              ? 'font-medium text-[var(--gsc-ink-primary)]'
                              : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/45 hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <MessageSquare
                              className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${
                                active ? 'text-[var(--cf-orange)]' : 'text-[var(--gsc-ink-muted)]'
                              }`}
                              strokeWidth={1.6}
                            />
                            <span className="truncate">{chat.title}</span>
                          </span>
                          {hasAttention && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-tau)] shrink-0 group-hover:opacity-0 transition-opacity"
                              title="含待裁决或进行中建议"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSidebarChat(e, chat.id)}
                          className="absolute right-1.5 top-1.5 z-20 rounded-[4px] p-1 text-[var(--gsc-ink-muted)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-crimson)] transition-opacity cursor-pointer"
                          aria-label={`删除对话 ${chat.title}`}
                          title="删除对话"
                        >
                          <Trash2 className="h-3 w-3" strokeWidth={1.6} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* 3. 信息库 */}
            <div className="pt-1 border-t border-[var(--gsc-border)]/70">
              <div className="px-2 pb-1 pt-2 text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                {t.nav.library}
              </div>
              <ul className="space-y-0.5">
                {LIBRARY_ITEMS.map(renderNavItem)}
              </ul>
            </div>

            {/* 4. 系统 */}
            <div className="pt-1 border-t border-[var(--gsc-border)]/70">
              <div className="px-2 pb-1 pt-2 text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                {t.nav.system}
              </div>
              <ul className="space-y-0.5">
                {SYSTEM_ITEMS.map(renderNavItem)}
              </ul>
            </div>
          </nav>
        </div>

        {/* 底部账户 + 设置齿轮（已替代原侧边栏设置项） + 主题切换 */}
        <div className="pt-3 border-t border-[var(--gsc-border)] space-y-1.5">
          <div className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-[6px] hover:bg-[var(--gsc-surface-muted)]/70 transition-colors duration-150">
            <button
              type="button"
              onClick={() => navigate('/settings/account')}
              title={t.nav.settings}
              aria-label={t.nav.settings}
              className="flex items-center gap-2 min-w-0 text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer truncate"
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
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className={`cf-keycap rounded-[6px] p-1.5 cursor-pointer transition-colors ${
                  isInSettings
                    ? 'bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                    : 'text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
                }`}
                title={t.nav.settings}
                aria-label={t.nav.settings}
              >
                <Settings className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => gscActions.toggleTheme()}
                className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title={store.settings.theme === 'light' ? t.nav.darkMode : t.nav.lightMode}
                aria-label={t.nav.darkMode}
              >
                {store.settings.theme === 'light' ? (
                  <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2.5 px-2 pt-0.5 text-[11px] text-[var(--gsc-ink-muted)]">
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="hover:text-[var(--cf-blue)] transition-colors duration-150 cursor-pointer"
            >
              {t.nav.replayTour}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => gscActions.resetDemoData()}
              className="hover:text-[var(--cf-blue)] transition-colors duration-150 cursor-pointer"
            >
              {t.nav.resetDemo}
            </button>
          </div>
        </div>
      </aside>

      {/* 右侧主区：48px 磨砂玻璃细框顶栏 + 阻尼惯性视图画布 */}
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
        <header
          className={`cf-glass-bar sticky top-0 z-20 flex shrink-0 items-center justify-between gap-8 border-b border-[var(--gsc-border)] px-6 transition-all duration-[280ms] [transition-timing-function:var(--ease-glide)] ${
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

      <GlobalAddMaterialModal />
      <TactileToastHost />
    </div>
  );
};
