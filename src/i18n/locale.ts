import type { AppLanguage } from '../types/gsc';

export interface LocaleStrings {
  nav: {
    workspace: string;
    start: string;
    overview: string;
    automations: string;
    recent: string;
    chat: string;
    allChats: string;
    newChat: string;
    noChats: string;
    library: string;
    clusters: string;
    raw: string;
    knowledge: string;
    system: string;
    profile: string;
    sync: string;
    extension: string;
    addMaterial: string;
    settings: string;
    replayTour: string;
    resetDemo: string;
    darkMode: string;
    lightMode: string;
  };
  crumbs: {
    workspace: string;
    start: string;
    overview: string;
    automations: string;
    recent: string;
    chat: string;
    library: string;
    raw: string;
    knowledge: string;
    objects: string;
    contexts: string;
    lightup: string;
    clusters: string;
    system: string;
    profile: string;
    sync: string;
    settings: string;
    modelRouting: string;
    docs: string;
    enterOverview: string;
    viewAllClusters: string;
    manualLightup: string;
    backToClusters: string;
  };
  settings: {
    pageTitle: string;
    pageSubtitle: string;
    savedToast: string;
    sections: {
      general: string;
      model: string;
      preferences: string;
      tags: string;
      account: string;
      integrations: string;
      storage: string;
      docs: string;
      danger: string;
    };
    general: {
      languageHeading: string;
      languageDesc: string;
      interfaceLanguage: string;
      interfaceLanguageHint: string;
      dateFormat: string;
      dateFormatHint: string;
      dateRelative: string;
      dateAbsolute: string;
      appearanceHeading: string;
      appearanceDesc: string;
      themeLabel: string;
      themeHint: string;
      themeLight: string;
      themeDark: string;
      themeSystem: string;
      englishFontLabel: string;
      englishFontHint: string;
      fontSans: string;
      fontManrope: string;
      fontSystem: string;
      fontSerif: string;
      densityLabel: string;
      densityHint: string;
      densityCompact: string;
      densityComfortable: string;
      densitySpacious: string;
    };
    preferences: {
      motionAndLandingHeading: string;
      reduceMotion: string;
      reduceMotionHint: string;
      toastLabel: string;
      toastHint: string;
      sidebarBadgeLabel: string;
      sidebarBadgeHint: string;
      defaultLanding: string;
      defaultLandingHint: string;
      landingStart: string;
      landingOverview: string;
      landingCluster: string;
      governanceHeading: string;
      governanceMode: string;
      governanceModeHint: string;
      governanceTiered: string;
      governanceStrict: string;
      undoWindow: string;
      undoWindowHint: string;
      lowConfidence: string;
      lowConfidenceHint: string;
      expandPlan: string;
      expandPlanHint: string;
      narrowCollapse: string;
      narrowCollapseHint: string;
      checkInHeading: string;
      checkInEnabled: string;
      checkInEnabledHint: string;
      checkInInterval: string;
      checkInIntervalHint: string;
      checkInMinutes: string;
    };
    account: {
      heading: string;
      desc: string;
      switchOrRegister: string;
      quickSwitchUser: string;
      localAccountName: string;
      companionName: string;
      tauRole: string;
      gammaRole: string;
      gammaToggle: string;
      gammaToggleHint: string;
      extBoundHeading: string;
      extBoundDesc: string;
      extManageBtn: string;
      extBound: string;
      extUnbound: string;
    };
    integrations: {
      extHeading: string;
      extDesc: string;
      extStatusOnline: string;
      extStatusOffline: string;
      extAutoMode: string;
      extAutoModeHint: string;
      extDefaultMode: string;
      openExtSettings: string;
      openExtPrototype: string;
      syncHeading: string;
      syncDesc: string;
      openSyncCenter: string;
    };
    storage: {
      shortcutsHeading: string;
      backupHeading: string;
      exportSettings: string;
      exportWorkspace: string;
      settingsSnapshotDone: string;
      workspaceSnapshotDone: string;
    };
    danger: {
      heading: string;
      desc: string;
      clearBtn: string;
      resetBtn: string;
    };
  };
}

const ZH_CN: LocaleStrings = {
  nav: {
    workspace: '工作台',
    start: '开始',
    overview: '概览',
    automations: '自动化',
    recent: '最近',
    chat: '对话',
    allChats: '全部 →',
    newChat: '新对话',
    noChats: '暂无历史对话',
    library: '信息库',
    clusters: 'Cluster',
    raw: '原始材料',
    knowledge: '知识台',
    system: '系统',
    profile: '用户画像',
    sync: '同步与接入',
    extension: '浏览器拓展',
    addMaterial: '添加资料',
    settings: '工作台设置与产品自述',
    replayTour: '重走引导',
    resetDemo: '重置演示',
    darkMode: '切换深色模式',
    lightMode: '切换浅色模式',
  },
  crumbs: {
    workspace: '工作台',
    start: '开始',
    overview: '概览',
    automations: '自动化',
    recent: '最近',
    chat: '对话',
    library: '信息库',
    raw: '原始材料',
    knowledge: '知识台',
    objects: '结构化对象',
    contexts: '上下文集合',
    lightup: '手动点亮',
    clusters: 'Cluster',
    system: '系统',
    profile: '用户画像',
    sync: '同步与接入',
    settings: '设置',
    modelRouting: '模型与路由',
    docs: '产品自述',
    enterOverview: '进入概览',
    viewAllClusters: '查看全部 Cluster',
    manualLightup: '手动点亮',
    backToClusters: '返回 Cluster 列表',
  },
  settings: {
    pageTitle: '设置',
    pageSubtitle: '统一配置界面语言、外观排版、模型路由、工作流护栏、拓展同步与本地数据。',
    savedToast: '设置已即时应用',
    sections: {
      general: '语言与外观',
      model: '模型与路由',
      preferences: '工作流与通知',
      tags: '标签体系',
      account: '账户与伴灵',
      integrations: '拓展与同步',
      storage: '快捷键与备份',
      docs: '产品自述',
      danger: '危险区',
    },
    general: {
      languageHeading: '语言与区域格式',
      languageDesc: '即时切换全局导航、设置面板与时间戳展示语言。',
      interfaceLanguage: '界面语言',
      interfaceLanguageHint: '切换后立即作用于工作台导航、面包屑与拓展设置',
      dateFormat: '时间展示格式',
      dateFormatHint: '控制列表与文档内的时间戳显示形态',
      dateRelative: '相对时间（如 2 小时前）',
      dateAbsolute: '精确时间（YYYY-MM-DD HH:mm）',
      appearanceHeading: '外观与阅读排版',
      appearanceDesc: '定制昼夜配色、全局无衬线/衬线字形以及全站阅读密度。',
      themeLabel: '界面主题',
      themeHint: '支持哑光深炭（默认）、极简浅石或自动跟随操作系统外观',
      themeLight: '极简浅石',
      themeDark: '哑光深炭',
      themeSystem: '跟随系统',
      englishFontLabel: '全局字体风格',
      englishFontHint: '默认采用 Inter Bold + 苹方/思源黑体，支持切换 Manrope、系统原生或编辑衬线',
      fontSans: 'Inter Bold',
      fontManrope: 'Manrope',
      fontSystem: '系统原生',
      fontSerif: 'Source Serif',
      densityLabel: '信息阅读字号',
      densityHint: '调节工作台与阅读器的基准字体尺度',
      densityCompact: '紧凑 13px',
      densityComfortable: '标准 14px',
      densitySpacious: '舒展 15px',
    },
    preferences: {
      motionAndLandingHeading: '交互反馈与默认落点',
      reduceMotion: '减少动态效果',
      reduceMotionHint: '关闭页面转场位移、数字滚动计数及思考试球脉冲，即时响应。',
      toastLabel: '操作触感提示气泡',
      toastHint: '在捕获、归档、保存设置时显示底部轻量确认反馈。',
      sidebarBadgeLabel: '侧边栏待裁决角标提醒',
      sidebarBadgeHint: '在「概览」导航旁显示待你确认的机器提案数量。',
      defaultLanding: '启动默认落点',
      defaultLandingHint: '进入工作台时优先呈现的视图',
      landingStart: '开始（一句话 + 输入框）',
      landingOverview: '概览（今日动态 + 待裁决）',
      landingCluster: '「智能床垫」产品线',
      governanceHeading: '人机裁决与工作流保护',
      governanceMode: '裁决闸门策略（分级治理）',
      governanceModeHint:
        '分级治理下，随手投喂的碎片先存为可撤回草稿；仅修改 Cluster 定义或对外共享时触发严格待确认。',
      governanceTiered: '分级治理（推荐）',
      governanceStrict: '严格全锁',
      undoWindow: '裁决可撤回时间窗',
      undoWindowHint: '采纳或跳过建议后，允许一键撤销的保留时长',
      lowConfidence: '低置信度提案醒目标注',
      lowConfidenceHint: '机器按文件名或弱规则生成的重命名建议标出黄色警示，降低误点采用。',
      expandPlan: '对话流默认展开计划卡步骤',
      expandPlanHint: '进入对话时直接展开 ≤ 5 步执行清单，便于检查每步来源与撤销。',
      narrowCollapse: '在 1280px 窄屏自动收起 Cluster 左栏',
      narrowCollapseHint: '优先保障中间“理解与能力问题”区不低于 560pt 阅读宽度。',
      checkInHeading: '可选进度提醒（混合主动 Check-in）',
      checkInEnabled: '开启长时间无操作轻提示（默认关闭）',
      checkInEnabledHint:
        '仅当对话停留在待确认或推进中且长时间无任何键盘/点击操作时弹出「继续 / 先审阅 / 停止」提醒卡片，绝不自动写入事实库。',
      checkInInterval: '无操作触发间隔',
      checkInIntervalHint: '设置连续无交互多长时间后在对话流末尾轻提示一次',
      checkInMinutes: '分钟',
    },
    account: {
      heading: '账户与伴灵',
      desc: '所有身份仅存在于本机工作台，支持一键切换成员身份或绑定浏览器拓展。',
      switchOrRegister: '切换 / 注册本地账户',
      quickSwitchUser: '快速切换当前工作台身份',
      localAccountName: '本地账户名称',
      companionName: '主伴灵称呼',
      tauRole: '承担空态引导、思考态光球与“待确认”提案发起。',
      gammaRole: '在多文档观点冲突时切入提供“另一个视角”。',
      gammaToggle: '文档结论冲突时唤醒伴灵 Gamma 提示',
      gammaToggleHint: '例如检测到两份备忘立论相反时，自动保留双视角而非强行合并。',
      extBoundHeading: '浏览器拓展同步账户',
      extBoundDesc: 'Chrome Side Panel 捕获的网页与划词将自动同步至该绑定工作区。',
      extManageBtn: '管理拓展绑定 ↗',
      extBound: '已绑定',
      extUnbound: '未绑定',
    },
    integrations: {
      extHeading: 'Chrome 浏览器拓展网关',
      extDesc: '查看与控制浏览器侧边栏拓展的连接状态、Auto Mode 与默认采集行为。',
      extStatusOnline: '已连接主工作台',
      extStatusOffline: '离线暂存队列模式',
      extAutoMode: 'Auto Mode 自动捕获',
      extAutoModeHint: '访问命中通配符规则的网页时自动收录为草稿材料。',
      extDefaultMode: '默认捕获形式',
      openExtSettings: '打开拓展详细设置',
      openExtPrototype: '进入拓展原型预览',
      syncHeading: '外部信息源连接概览',
      syncDesc: '管理已挂载到 GSC 工作台的笔记库、协同文档与本地文件夹来源。',
      openSyncCenter: '前往同步与导出中心',
    },
    storage: {
      shortcutsHeading: '键盘快捷键',
      backupHeading: '本地存储与全量备份',
      exportSettings: '导出设置快照',
      exportWorkspace: '导出全量工作台备份',
      settingsSnapshotDone: '已导出当前设置快照（密钥字段已脱敏）。',
      workspaceSnapshotDone: '已导出完整工作台 JSON 备份（含材料、Cluster、提案与设置）。',
    },
    danger: {
      heading: '危险区',
      desc: '清空本地工作台数据将移除所有 Cluster、条目与提案（可用于验证全站空态表现）。之后可随时点击“恢复演示默认数据”。',
      clearBtn: '清空全部数据',
      resetBtn: '恢复演示默认数据',
    },
  },
};

const ZH_TW: LocaleStrings = {
  ...ZH_CN,
  nav: {
    workspace: '工作台',
    start: '開始',
    overview: '概覽',
    automations: '自動化',
    recent: '最近',
    chat: '對話',
    allChats: '全部 →',
    newChat: '新對話',
    noChats: '暫無歷史對話',
    library: '資訊庫',
    clusters: 'Cluster',
    raw: '原始材料',
    knowledge: '知識台',
    system: '系統',
    profile: '使用者畫像',
    sync: '同步與接入',
    extension: '瀏覽器擴充',
    addMaterial: '新增資料',
    settings: '工作台設定與產品說明',
    replayTour: '重走引導',
    resetDemo: '重設示範',
    darkMode: '切換深色模式',
    lightMode: '切換淺色模式',
  },
  crumbs: {
    ...ZH_CN.crumbs,
    workspace: '工作台',
    start: '開始',
    overview: '概覽',
    automations: '自動化',
    recent: '最近',
    chat: '對話',
    library: '資訊庫',
    raw: '原始材料',
    knowledge: '知識台',
    objects: '結構化物件',
    contexts: '上下文集合',
    lightup: '手動點亮',
    clusters: 'Cluster',
    system: '系統',
    profile: '使用者畫像',
    sync: '同步與接入',
    settings: '設定',
    modelRouting: '模型與路由',
    docs: '產品說明',
    enterOverview: '進入概覽',
    viewAllClusters: '檢視全部 Cluster',
    manualLightup: '手動點亮',
    backToClusters: '返回 Cluster 列表',
  },
  settings: {
    ...ZH_CN.settings,
    pageTitle: '設定',
    pageSubtitle: '統一設定介面語言、外觀排版、模型路由、工作流護欄、擴充同步與本機資料。',
    savedToast: '設定已即時套用',
    sections: {
      general: '語言與外觀',
      model: '模型與路由',
      preferences: '工作流與通知',
      tags: '標籤體系',
      account: '帳戶與伴靈',
      integrations: '擴充與同步',
      storage: '快捷鍵與備份',
      docs: '產品說明',
      danger: '危險區',
    },
    general: {
      ...ZH_CN.settings.general,
      languageHeading: '語言與區域格式',
      languageDesc: '即時切換全域導覽、設定面板與時間戳顯示語言。',
      interfaceLanguage: '介面語言',
      interfaceLanguageHint: '切換後立即套用於工作台導覽、麵包屑與擴充設定',
      dateFormat: '時間顯示格式',
      dateFormatHint: '控制列表與文件內的時間戳顯示形式',
      dateRelative: '相對時間（如 2 小時前）',
      dateAbsolute: '精確時間（YYYY-MM-DD HH:mm）',
      appearanceHeading: '外觀與閱讀排版',
      appearanceDesc: '自訂日夜配色、全域無襯線/襯線字形以及全站閱讀密度。',
      themeLabel: '介面主題',
      themeHint: '支援啞光深炭（預設）、極簡淺石或自動跟隨作業系統外觀',
      themeLight: '極簡淺石',
      themeDark: '啞光深炭',
      themeSystem: '跟隨系統',
      englishFontLabel: '全域字體風格',
      englishFontHint: '預設採用 Inter Bold + 蘋方/思源黑體，支援切換 Manrope、系統原生或編輯襯線',
      fontSans: 'Inter Bold',
      fontManrope: 'Manrope',
      fontSystem: '系統原生',
      fontSerif: 'Source Serif',
      densityLabel: '資訊閱讀字級',
      densityHint: '調整工作台與閱讀器的基準字體尺度',
      densityCompact: '緊湊 13px',
      densityComfortable: '標準 14px',
      densitySpacious: '舒展 15px',
    },
    preferences: {
      ...ZH_CN.settings.preferences,
      checkInHeading: '可選進度提醒（混合主動 Check-in）',
      checkInEnabled: '開啟長時間無操作輕提示（預設關閉）',
      checkInEnabledHint:
        '僅當對話停留在待確認或推進中且長時間無鍵盤/點擊操作時彈出「繼續 / 先審閱 / 停止」提醒卡片，絕不自動寫入事實庫。',
      checkInInterval: '無操作觸發間隔',
      checkInIntervalHint: '設定連續無互動多久後於對話流末尾輕提示一次',
      checkInMinutes: '分鐘',
    },
  },
};

const EN_US: LocaleStrings = {
  nav: {
    workspace: 'Workspace',
    start: 'Start',
    overview: 'Overview',
    automations: 'Automations',
    recent: 'Recent',
    chat: 'Conversations',
    allChats: 'All →',
    newChat: 'New Chat',
    noChats: 'No conversation history',
    library: 'Library',
    clusters: 'Clusters',
    raw: 'Raw Materials',
    knowledge: 'Knowledge',
    system: 'System',
    profile: 'User Portrait',
    sync: 'Sync & Gateways',
    extension: 'Browser Extension',
    addMaterial: 'Add Material',
    settings: 'Workspace Settings & Docs',
    replayTour: 'Replay Tour',
    resetDemo: 'Reset Demo',
    darkMode: 'Switch to Dark Mode',
    lightMode: 'Switch to Light Mode',
  },
  crumbs: {
    workspace: 'Workspace',
    start: 'Start',
    overview: 'Overview',
    automations: 'Automations',
    recent: 'Recent',
    chat: 'Chat',
    library: 'Library',
    raw: 'Raw Materials',
    knowledge: 'Knowledge',
    objects: 'Objects',
    contexts: 'Contexts',
    lightup: 'Manual Light-up',
    clusters: 'Clusters',
    system: 'System',
    profile: 'User Portrait',
    sync: 'Sync & Gateways',
    settings: 'Settings',
    modelRouting: 'Models & Routing',
    docs: 'Product Docs',
    enterOverview: 'Open Overview',
    viewAllClusters: 'All Clusters',
    manualLightup: 'Manual Light-up',
    backToClusters: 'Back to Clusters',
  },
  settings: {
    pageTitle: 'Settings',
    pageSubtitle:
      'Configure interface language, typography, model routing, governance guardrails, extension sync, and backups.',
    savedToast: 'Settings applied',
    sections: {
      general: 'Language & Display',
      model: 'Models & Routing',
      preferences: 'Workflow & Alerts',
      tags: 'Tag Taxonomy',
      account: 'Account & Spirits',
      integrations: 'Extension & Sync',
      storage: 'Shortcuts & Backup',
      docs: 'About & Docs',
      danger: 'Danger Zone',
    },
    general: {
      languageHeading: 'Language & Regional Format',
      languageDesc:
        'Switch workspace chrome, settings panels, and relative timestamp formatting immediately.',
      interfaceLanguage: 'Interface Language',
      interfaceLanguageHint:
        'Applies live across navigation, breadcrumbs, settings, and extension options',
      dateFormat: 'Timestamp Format',
      dateFormatHint: 'Controls how timestamps appear in lists and document mastheads',
      dateRelative: 'Relative (e.g. 2h ago)',
      dateAbsolute: 'Exact (YYYY-MM-DD HH:mm)',
      appearanceHeading: 'Appearance & Typography',
      appearanceDesc:
        'Customize matte dark/light palette, geometric sans or editorial serif pairing, and reading scale.',
      themeLabel: 'Color Theme',
      themeHint: 'Choose Matte Obsidian (default), Light Alabaster, or match your OS appearance',
      themeLight: 'Light Alabaster',
      themeDark: 'Matte Obsidian',
      themeSystem: 'System',
      englishFontLabel: 'Typography Style',
      englishFontHint:
        'Defaults to Inter Bold + Noto Sans SC; switch anytime to Manrope, System UI, or Source Serif',
      fontSans: 'Inter Bold',
      fontManrope: 'Manrope',
      fontSystem: 'System UI',
      fontSerif: 'Source Serif',
      densityLabel: 'Reading Scale',
      densityHint: 'Adjust the base typographic scale across tables and readers',
      densityCompact: 'Compact 13px',
      densityComfortable: 'Standard 14px',
      densitySpacious: 'Spacious 15px',
    },
    preferences: {
      motionAndLandingHeading: 'Feedback & Startup',
      reduceMotion: 'Reduce Motion',
      reduceMotionHint:
        'Disable page glide offsets, counters, and thinking orb pulses for instant transitions.',
      toastLabel: 'Tactile Confirmation Toasts',
      toastHint:
        'Show subtle bottom confirmation feedback on captures, verdicts, and saved preferences.',
      sidebarBadgeLabel: 'Sidebar Pending Proposal Counter',
      sidebarBadgeHint:
        'Display pending machine proposals count next to Overview in the left navigation.',
      defaultLanding: 'Default Landing View',
      defaultLandingHint: 'Preferred view when opening the GSC workspace',
      landingStart: 'Start (One-line prompt & feed)',
      landingOverview: 'Overview (Today & Pending Verdicts)',
      landingCluster: 'Smart Mattress Line Cluster',
      governanceHeading: 'Human-in-the-Loop Guardrails',
      governanceMode: 'Verdict Gate Policy',
      governanceModeHint:
        'Tiered governance saves quick drops as undoable drafts; strict mode locks every edit.',
      governanceTiered: 'Tiered (Recommended)',
      governanceStrict: 'Strict Lock',
      undoWindow: 'Verdict Undo Window',
      undoWindowHint: 'Retention duration for one-click verdict rollback',
      lowConfidence: 'Highlight Low-Confidence Proposals',
      lowConfidenceHint:
        'Flag heuristic rename suggestions with amber caution to prevent accidental approval.',
      expandPlan: 'Expand Plan Steps in Chat by Default',
      expandPlanHint:
        'Automatically expand multi-step action plans to inspect sources and undo controls.',
      narrowCollapse: 'Auto-Collapse Left Cluster Column on Narrow Screens',
      narrowCollapseHint:
        'Prioritize at least 560pt reading width for central Consensus & Question cards.',
      checkInHeading: 'Optional Progress Check-in (Mixed-Initiative)',
      checkInEnabled: 'Enable Inactivity Check-in Note (Default OFF)',
      checkInEnabledHint:
        'Shows a lightweight Continue / Review / Stop card only after sustained inactivity; never auto-writes to your library.',
      checkInInterval: 'Inactivity Interval',
      checkInIntervalHint: 'Idle duration before displaying a gentle check-in note in chat',
      checkInMinutes: 'min',
    },
    account: {
      heading: 'Account & Companion Spirits',
      desc: 'Identities live locally in your browser workbench. Switch member profiles or inspect extension binding.',
      switchOrRegister: 'Switch / Register Account',
      quickSwitchUser: 'Quick-Switch Active Workspace Profile',
      localAccountName: 'Local Account Label',
      companionName: 'Primary Companion Name',
      tauRole: 'Handles onboarding guidance, thinking orbs, and pending proposals.',
      gammaRole: 'Surfaces contrasting perspectives when source documents conflict.',
      gammaToggle: 'Wake Companion Gamma on Conflicting Documents',
      gammaToggleHint:
        'Preserve dual viewpoints rather than force-merging contradictory evidence.',
      extBoundHeading: 'Browser Extension Bound Account',
      extBoundDesc:
        'Pages and excerpts captured from Chrome Side Panel sync directly into this workspace.',
      extManageBtn: 'Manage Extension Binding ↗',
      extBound: 'Bound',
      extUnbound: 'Unbound',
    },
    integrations: {
      extHeading: 'Chrome Browser Extension Gateway',
      extDesc:
        'Inspect and control Side Panel connection state, Auto Mode, and default capture behavior.',
      extStatusOnline: 'Connected to Main Workspace',
      extStatusOffline: 'Offline Queue Mode',
      extAutoMode: 'Auto Mode Capture',
      extAutoModeHint:
        'Automatically save visited pages matching wildcard rules into draft context.',
      extDefaultMode: 'Default Capture Mode',
      openExtSettings: 'Open Extension Options',
      openExtPrototype: 'Open Extension Prototype',
      syncHeading: 'External Sync Sources',
      syncDesc:
        'Review connected note libraries, collaborative docs, and local watch folders.',
      openSyncCenter: 'Open Sync & Export Center',
    },
    storage: {
      shortcutsHeading: 'Keyboard Shortcuts',
      backupHeading: 'Local Storage & Full Backup',
      exportSettings: 'Export Settings JSON',
      exportWorkspace: 'Export Full Workspace Backup',
      settingsSnapshotDone: 'Settings snapshot exported (API key redacted).',
      workspaceSnapshotDone:
        'Full workspace backup exported (items, clusters, proposals, and settings).',
    },
    danger: {
      heading: 'Danger Zone',
      desc: 'Clearing local data removes all Clusters, items, and proposals. You can restore demo data anytime.',
      clearBtn: 'Clear All Data',
      resetBtn: 'Restore Demo Data',
    },
  },
};

export function getLocaleStrings(language: AppLanguage = 'zh-CN'): LocaleStrings {
  if (language === 'en-US') return EN_US;
  if (language === 'zh-TW') return ZH_TW;
  return ZH_CN;
}
