import React from 'react';
import { AppShell } from './components/shell/AppShell';
import { ActionButton } from './components/ui/Primitives';
import { ChatPage } from './pages/ChatPage';
import { ClusterDetailPage } from './pages/ClusterDetailPage';
import { ClustersPage } from './pages/ClustersPage';
import { ExtensionPrototypePage } from './pages/ExtensionPrototypePage';
import { ExtensionSettingsPage } from './pages/ExtensionSettingsPage';
import {
  KnowledgeWorkspacePage,
  type KnowledgeViewId,
} from './pages/KnowledgeWorkspacePage';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { OverviewPage } from './pages/OverviewPage';
import { RawPage } from './pages/RawPage';
import { RecentlyPage } from './pages/RecentlyPage';
import { SettingsPage, type SettingsSectionId } from './pages/SettingsPage';
import { StartPage } from './pages/StartPage';
import { SyncPage } from './pages/SyncPage';
import { UserCanvasPage } from './pages/UserCanvasPage';
import { navigate, useRouter } from './router';
import { gscActions, useGscStore } from './store/store';

export default function App() {
  const { route } = useRouter();
  const store = useGscStore();

  // Onboarding 与 Login / Register 使用独立舞台（无干扰）
  if (route.base === '/onboarding') {
    return <OnboardingPage />;
  }
  if (route.base === '/login') {
    return <LoginPage initialMode="login" />;
  }
  if (route.base === '/register') {
    return <LoginPage initialMode="register" />;
  }
  if (route.base === '/extension') {
    if (route.paramId === 'settings') {
      return <ExtensionSettingsPage />;
    }
    return <ExtensionPrototypePage />;
  }

  let breadcrumb: string[] = ['开始'];
  let fullBleed = false;
  let headerRight: React.ReactNode = null;
  let content: React.ReactNode = <StartPage />;

  switch (route.base) {
    case '/':
      breadcrumb = ['GSC', '开始'];
      headerRight = (
        <ActionButton size="sm" variant="outline" onClick={() => navigate('/overview')}>
          进入概览
        </ActionButton>
      );
      content = <StartPage />;
      break;

    case '/overview':
      breadcrumb = ['工作台', '概览'];
      headerRight = (
        <ActionButton size="sm" variant="outline" onClick={() => navigate('/clusters')}>
          查看全部 Cluster
        </ActionButton>
      );
      content = <OverviewPage />;
      break;

    case '/recent':
      breadcrumb = ['工作台', '最近'];
      content = <RecentlyPage />;
      break;

    case '/chat':
      breadcrumb = ['工作台', '对话'];
      fullBleed = true;
      content = <ChatPage chatId={route.paramId} />;
      break;

    case '/raw':
      breadcrumb = ['信息库', '原始材料'];
      headerRight = (
        <div className="flex items-center gap-2">
          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => navigate('/knowledge/lightup')}
          >
            手动点亮
          </ActionButton>
          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => gscActions.openAddMaterialModal()}
          >
            添加资料
          </ActionButton>
        </div>
      );
      content = <RawPage selectedId={route.paramId} />;
      break;

    case '/knowledge': {
      const validViews: KnowledgeViewId[] = ['objects', 'contexts', 'lightup'];
      const view: KnowledgeViewId = validViews.includes(
        route.paramId as KnowledgeViewId
      )
        ? (route.paramId as KnowledgeViewId)
        : 'objects';
      const viewLabel =
        view === 'objects'
          ? '结构化对象'
          : view === 'contexts'
          ? '上下文集合'
          : '手动点亮';
      breadcrumb = ['信息库', '知识台', viewLabel];
      content = (
        <KnowledgeWorkspacePage
          initialView={view}
          selectedObjectId={view === 'objects' ? route.subId : undefined}
          initialQuery={route.query.get('q') ?? ''}
        />
      );
      break;
    }

    // 向后兼容旧路由，直接映射到「知识台」对应视角
    case '/objects':
      breadcrumb = ['信息库', '知识台', '结构化对象'];
      content = (
        <KnowledgeWorkspacePage
          initialView="objects"
          selectedObjectId={route.paramId}
        />
      );
      break;

    case '/contexts':
      breadcrumb = ['信息库', '知识台', '上下文集合'];
      content = (
        <KnowledgeWorkspacePage
          initialView="contexts"
          initialQuery={route.query.get('q') ?? ''}
        />
      );
      break;

    case '/lightup':
      breadcrumb = ['信息库', '知识台', '手动点亮'];
      content = <KnowledgeWorkspacePage initialView="lightup" />;
      break;

    case '/clusters':
      if (route.paramId) {
        const target = store.clusters.find((c) => c.id === route.paramId);
        breadcrumb = ['信息库', 'Cluster', target?.name ?? route.paramId];
        fullBleed = true;
        headerRight = (
          <ActionButton size="sm" variant="outline" onClick={() => navigate('/clusters')}>
            返回 Cluster 列表
          </ActionButton>
        );
        content = <ClusterDetailPage clusterId={route.paramId} />;
      } else {
        breadcrumb = ['信息库', 'Cluster'];
        content = <ClustersPage />;
      }
      break;

    case '/user':
      breadcrumb = ['系统', '用户画像'];
      fullBleed = true;
      content = <UserCanvasPage />;
      break;

    case '/sync':
      breadcrumb = ['系统', '同步与导出'];
      content = <SyncPage />;
      break;

    case '/models':
      breadcrumb = ['系统', '设置', '模型与路由'];
      content = <SettingsPage initialSection="model" />;
      break;

    case '/settings': {
      const validSections: SettingsSectionId[] = [
        'model',
        'tags',
        'preferences',
        'account',
        'storage',
        'docs',
        'danger',
      ];
      const section = validSections.includes(route.paramId as SettingsSectionId)
        ? (route.paramId as SettingsSectionId)
        : 'model';
      breadcrumb =
        section === 'docs' ? ['系统', '设置', '产品自述'] : ['系统', '设置'];
      content = <SettingsPage initialSection={section} />;
      break;
    }

    case '/docs':
      breadcrumb = ['系统', '设置', '产品自述'];
      content = <SettingsPage initialSection="docs" />;
      break;

    default:
      breadcrumb = ['GSC', '开始'];
      content = <StartPage />;
      break;
  }

  return (
    <AppShell
      currentPath={route.path}
      currentBase={route.base}
      currentParamId={route.paramId}
      breadcrumb={breadcrumb}
      headerRight={headerRight}
      fullBleed={fullBleed}
    >
      {content}
    </AppShell>
  );
}
