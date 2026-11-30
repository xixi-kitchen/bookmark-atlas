# Changelog

## v0.9.10 - 2026-11-28

Open webpages on the canvas, expand them with the new toolbar, and use optional read-only previews for supported links. The redesigned support page links to Ko-fi, WeChat Pay and Alipay.

在画板上直接加载网页，使用新版工具栏刷新或全屏查看。支持的网站还可主动打开只读预览。新版支持页提供 Ko-fi、微信支付和支付宝入口。

[Full release notes / 完整更新说明](docs/releases/v0.9.10.md)

## v0.9.9 - 2026-11-25

AI organization now reaches your browser’s bookmark list. Sort saved links into existing folders or plan a new structure, and review the changes before applying them. Canvas AI still helps you arrange selected cards.

AI 整理扩展到了浏览器书签列表。你可以把收藏归入已有文件夹或规划新目录，先预览，再确认应用。画布里的 AI 整理仍可用来排布选中的卡片。

[Full release notes / 完整更新说明](docs/releases/v0.9.9.md)

## v0.9.8 - 2026-11-10

Add an interactive webpage beside your notes straight from the Chrome extension popup. Keep the same page as a browser bookmark if you choose.

用 Chrome 扩展弹窗把可交互的网页直接放到笔记旁边，并可选择同时保存为浏览器书签。

[Full release notes / 完整更新说明](docs/releases/v0.9.8.md)

## v0.9.7 - 2026-10-26

Edge first public edition. Package frozen and store marked updated on 2026-10-26; Live / Public availability confirmed on 2026-10-28 (exact publication timestamp unavailable). Chrome Web Store remains v0.9.6. Native local Edge acceptance passed; real two-device Edge sync acceptance is pending.

### English

- Release Edge native favorites, full Excalidraw canvas, unified search, toolbar capture, optional AI and hands-on learning for a separate store edition.
- Add GitHub/community links and browser-specific, independent English/Chinese guides and privacy pages.
- Localize the default search engine name across old configurations, menus, placeholders and direct-search suggestions while keeping stored IDs.
- Add quiet slow-embed help, reduce redundant URL work and remove Bilibili's intermediate iframe on URL change; preserve sandbox and playback behavior.
- Separate Edge draft metadata and notes from the published Chrome channel. Production packages exclude the fixed test key; no new mandatory permission, dependency, payment feature or cross-browser sync.
- Pin bundled DOMPurify3.4.17 and lodash-es4.18.1 compatible upstream security fixes; other dependency advisories remain separately assessed.

### 中文

- 发布独立 Edge 初版：原生收藏夹、完整 Excalidraw 画布、统一搜索、工具栏收藏、可选 AI 和实操引导。
- 增加 GitHub／社区入口及各自独立的中英文 Edge 指南和隐私页面。
- 默认搜索名称在旧配置、菜单、占位提示和直接搜索建议中统一本地化，保留已有存储 ID。
- 增加安静的慢加载帮助，减少重复网址处理并修复 B站切换网址的中间 iframe；保留沙箱和播放行为。
- Edge 草稿元数据与 Chrome 已发布渠道分开；正式包不含测试 key，不新增必需权限、依赖、支付或跨浏览器同步。
- 固定打包 DOMPurify3.4.17 和 lodash-es4.18.1 的兼容上游安全修复，其他依赖告警仍单独评估。

上述版本日期为安装包冻结及商店标注的更新时间；2026-10-28 已核实 Edge 公开上架。本机功能已验收，双设备同步仍待测试。完整说明见 docs/releases/v0.9.7.md。

## v0.9.6 - 2026-10-21

Formal package freeze date; Chrome Web Store submission, approval, and publication are separate channel events. This entry does not claim store approval or availability.

### English

- Added optional hands-on chapters for basics, webpage capture, and AI organization. Progress follows successful real actions; returning users are not forced to restart completed basics.
- Added local pause, resume, and chapter replay, with one active guide coordinated across open extension pages.
- Added a fully offline AI demonstration that requires no API key, sends no requests, leaves the real canvas untouched, and does not count as completing real AI organization.
- Improved guidance to highlight the exact button or field while keeping the canvas interactive; collapsible English and Chinese lessons adapt to narrow windows and offer recovery when a target, selection, or preview is unavailable.
- Added complete, version-specific bilingual introductions with categorized changes, benefits, entry points, starting steps, and notices. Introductions remain available after unread markers expire; unknown versions do not borrow another version's content.
- Added a release-notes standard and validation gate requiring an introduction for the package version. Small updates remain quiet notes; additional feature teaching requires explicit release metadata and never replaces the introduction.
- Kept reading notes, using a feature, and completing a lesson independent. Existing bookmarks, canvas data, saved settings, permissions, AI consent, browser support, and sync boundaries are unchanged.

### 中文

- 增加基础体验、随手收藏网页与可选 AI 整理实操章节，真实操作成功后才推进进度；老用户不会被要求重新学习已完成的基础课程。
- 增加本机暂停、续学与章节重播，并在多个扩展页面之间协调单一指南展示。
- 增加完全离线的 AI 效果演示：无需 API Key、不发送请求、不改真实画布，也不计为完成真实 AI 整理。
- 引导精准高亮所需按钮或输入框，同时保留画布交互；可折叠的中英说明适配窄窗口，目标入口、选区或预览丢失时提供恢复指引。
- 增加逐版本完整双语介绍，包含分类变化、用户收益、具体入口、上手步骤与注意事项；未读提示过期后仍可查看，未知版本不会借用其他版本正文。
- 增加版本介绍规范与发布校验门禁，要求当前包版本有自己的介绍。小更新安静提示，额外新功能教学需明确配置，且不能替代版本介绍。
- 阅读说明、使用功能与完成课程独立记录；保留已有书签、画布数据、已保存设置、权限、AI 同意机制、浏览器支持及同步边界。

上述日期为正式包冻结日期；Chrome 应用商店提交、批准和实际上架是独立渠道事件，本条不代表已通过审核或已上架。

## v0.9.5 - 2026-10-19

### English

- Simplified workspace actions into Settings and contextual canvas menus, kept the Excalidraw theme as the default, and improved narrow-screen search layout.
- Fixed a canvas initialization race that could misclassify an incoming update as a local conflict before the saved scene had loaded.
- Added icon, compact, and detailed bookmark cards, canvas-only notes, and explicit layout previews. Existing cards and positions are preserved; new imports default to compact.
- Made bookmark icons open websites directly in a new tab while retaining selection, dragging, and keyboard navigation; aligned each card style and added a shortened URL to detailed cards.
- Added optional AI organization with a user-configured compatible HTTPS endpoint: review selected metadata, preview groups and notes, then apply an undoable canvas change without reorganizing native bookmarks.
- Added local-only AI settings, model discovery, a separate model connectivity test, and clearing saved configuration. Saved API keys use AES-GCM-256 encryption with endpoint binding and are excluded from sync and backups; encryption keys are generated locally, not bundled.
- Added extension-icon capture into Other bookmarks / Bookmark Atlas and a durable local canvas-insertion queue. Choose whether to open the canvas after capture or stay on the current page and organize later.
- Added Settings language switching between Follow browser, English, and Simplified Chinese without reloading or resetting the canvas; language and capture-navigation preferences stay local.

### 中文

- 将工作区操作收纳到设置和画布上下文菜单，保持 Excalidraw 为默认主题，并优化窄屏搜索栏布局。
- 修复画布初始化期间的竞态，避免已保存场景尚未载入时把传入更新误判为本机冲突。
- 增加图标、简洁、详细三种书签卡片、画布备注和明确确认的排布预览。保留旧卡片及位置，新导入默认使用简洁形式。
- 单击书签图标可在新标签页打开，同时保留选择、拖动和键盘操作；分别对齐三种卡片，详细卡片增加缩略网址。
- 增加自配兼容 HTTPS 接口的可选 AI 整理：确认选中元数据，预览分组和备注后再应用，可撤销，不重排原生书签。
- 增加仅限本机的 AI 设置、模型拉取、独立模型连通测试和清除配置。已保存 API Key 使用 AES-GCM-256 加密并绑定接口，不参与同步或备份；加密密钥本机生成，不内置在安装包中。
- 点击扩展图标可保存当前网页到「其他书签 / Bookmark Atlas」，并通过可靠本机队列添加至画布；可选择添加后打开画布，或留在当前页面稍后集中整理。
- 设置中可在跟随浏览器、English 和简体中文之间切换，不刷新或重置画布；语言及收藏跳转偏好仅保存在本机。

## v0.9.4 - 2026-09-11

### English

- Reworked canvas conflict detection around the last acknowledged cloud version, so normal upload acknowledgements and stale cloud echoes no longer produce a conflict prompt.
- Same-device tabs now converge silently to the newest saved canvas; a local recovery snapshot is kept before an automatic replacement.
- Kept zoom, viewport position, sidebar state, and drawing-tool preferences local so ordinary navigation no longer creates cloud revisions.
- Added a backward-compatible sync fingerprint version and parent fingerprint so real cross-device branches remain protected.
- Stopped device-local bookmark reconciliation from rewriting shared canvas content and causing repeated sync churn.

### 中文

- 按最后确认的云端版本重构画布冲突判断，正常上传确认和旧云端回声不再触发冲突弹窗。
- 同一设备的多个标签页会静默收敛到最新保存的画布；自动替换前会保留一份本机恢复快照。
- 缩放、视口位置、侧边栏和绘图工具偏好只保存在本机，普通浏览操作不再制造云端版本。
- 增加向后兼容的同步指纹版本与父版本指纹，真正的跨设备分叉仍保留冲突保护。
- 本机书签解析不再重写共享画布，避免不同设备之间反复产生同步更新。

## v0.9.3 - 2026-09-10

### English

- Fixed same-device canvas synchronization so a saved change in one open tab applies automatically in another tab when the receiving tab has no unsaved edit.
- Preserved explicit conflict protection for truly concurrent local edits and for unsynced cross-device changes.
- Added an optional, replayable three-step first-run guide that focuses the real search box and opens the real Excalidraw canvas.
- Added a fixed-width Help menu with quick-guide replay, version highlights, and a link to the full GitHub release history.
- Added bilingual release notes, support and contribution guides, valid GitHub Issue Forms, and automated release-metadata verification.
- Added repeatable Chrome, Edge, and Safari MV3 build checks. Edge remains a compatibility candidate pending real sideload and two-device acceptance; Safari remains feasibility-only.

### 中文

- 修复同设备多标签页画布同步：一个标签页保存后，只要接收标签页没有未保存编辑，就会自动应用更新。
- 保留真正并发编辑和跨设备未同步修改的冲突保护，不会静默覆盖。
- 增加可跳过、可重播的三步首次引导，可直接聚焦真实搜索框并打开真实 Excalidraw 画布。
- 增加固定宽度帮助菜单，可重播引导、查看版本重点并进入完整 GitHub 更新历史。
- 增加中英文发布说明、支持与贡献文档、有效的 GitHub Issue Form，以及版本发布元数据检查。
- 增加可重复执行的 Chrome、Edge 和 Safari MV3 构建检查。Edge 仍需真实侧载与双设备验收；Safari 仅完成可行性构建。

## v0.9.2 - 2026-09-07

### English

- Previous release included initial real-time sync + conflict detection foundation, improved embedding safety policy, and pre-search enhancements.

### 中文

- 上一版本完成了实时同步与冲突检测基础、网页嵌入安全策略增强，以及预搜索体验优化。

## v0.9.1 - 2026-09-04

### English

- Previous maintenance and polish release prior to v0.9.2.

### 中文

- 0.9.2 之前的维护与体验优化发布。
