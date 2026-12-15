# GSC Onboarding UI/UX Module (`src/onboarding/`)

独立的 **Onboarding UI/UX 模块目录**，将引导流程的视图、交互状态、伴灵语音、配置文案与右侧实时笔记画布从主应用中解耦出来，方便团队单独迭代、重构或独立预览。

---

## 目录结构

```text
src/onboarding/
├── index.ts                              # 对外唯一导出入口（供 App.tsx 等宿主引入）
├── OnboardingPage.tsx                    # 宿主胶水层（衔接 GSC Store、路由跳转与 Context Passport）
├── OnboardingView.tsx                    # 纯 UI/UX 引导主视图（不直接依赖全局 Store / Router）
├── types.ts                              # 模块独立类型与 OnboardingViewProps 接口契约
├── onboardingConfig.ts                   # 4 阶段文案、平台清单、预设坐标与 3 题校准配置（三语）
├── onboardingVoice.ts                    # Tau 语音播报引擎（支持 Fish Audio 代理与浏览器原生 TTS）
├── onboarding.css                        # Onboarding 专属 Liquid Glass 光学材质、高光边缘、焦散光晕与动效
└── components/
    ├── DraggableTauCompanion.tsx         # 视口自由拖拽 Tau 伴灵与磨砂玻璃转向气泡
    ├── MinimalistProfileStream.tsx       # 右侧无分区整块 Liquid Glass 实时上下文笔记画布
    └── OnboardingBrandMark.tsx           # 极简平台标识（X / ChatGPT / Claude / Substack / Notion / Obsidian）
```

---

## 模块边界与独立开发方式

### 1. 纯 UI/UX 层 (`OnboardingView.tsx`)
`OnboardingView` 仅通过 `OnboardingViewProps`（见 `types.ts`）与外部通信：
- 输入：`userName`、`initialCompanionName`、`language`、`theme`、`headerLanguageSlot`
- 输出回调：`onToggleTheme()`、`onComplete(payload)`、`onSkip()`、`onCopyPassport(summary)`

这意味着 Onboarding 团队可以直接在独立沙盒或 Storybook 中传入 Mock Props 调试 UI/UX，无需启动完整的工作台 Store。

### 2. 宿主桥接层 (`OnboardingPage.tsx`)
`OnboardingPage` 负责将 `OnboardingView` 接入 GSC 主应用：
- 读取 `useGscStore()` 用户姓名、伴灵名称、语言与主题状态
- 将最终确认的数据写入 `gscActions.completeOnboardingWithProfile(...)` 并导航至 `/`
- 注入顶栏语言快速切换控件 `<LanguageQuickSwitch compact />`

### 3. 四段式交互节奏
1. **Origins (`connect`)**：品牌图标矩阵 + 轻量授权弹层 + 坐标输入框。
2. **Profile & Tau (`synthesize`)**：思考波点过渡、画像与标签就绪、Tau 登场与行内改名。
3. **Initialize (`calibrate`)**：可全屏自由拖拽的 Tau 语音引导（3 个校准问题），每步实时联动右侧笔记写入动画。
4. **Launch (`homecoming`)**：定稿欢迎页 + Gamma 角落探头 + Scroll Down 展开工作台入口与 Context Passport 复制。
