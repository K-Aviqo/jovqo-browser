/* ============================================================
   JOVQO Browser — Complete Bilingual I18n Engine (zh-CN / en)
   Zero mixed-language strings across all Chrome, Sidebar,
   Settings, New Tab, Reader Mode, Modals & Screenshot and Annotation.
   ============================================================ */

window.JovqoI18n = (function () {
  let currentLang = 'zh-CN';

  const DICT = {
    'zh-CN': {
      appTitle: 'JOVQO Browser',
      brandTitle: 'JOVQO Browser — 作者 JOVQO',
      newTab: '新标签页',
      newTabTip: '新建标签页 (Ctrl+T)',
      reopenTabTip: '恢复刚关闭的标签页 (Ctrl+Shift+T)',
      newGroupTip: '新建标签分组',
      profilePillTip: '配置文件与无痕窗口',
      defaultProfileName: '主配置文件 (JOVQO)',
      incognitoBadge: '无痕模式',
      winMin: '最小化',
      winMax: '最大化 / 还原',
      winClose: '关闭窗口',
      backTip: '后退 (Alt+←)',
      forwardTip: '前进 (Alt+→)',
      reloadTip: '刷新 / 停止 (Ctrl+R)',
      homeTip: '主页',
      shieldTip: '广告与追踪防护',
      engineSwitchTip: '切换默认搜索引擎',
      omniboxPlaceholder: '输入网址、关键词，或使用 @g / @bd / @bili 快捷搜索...',
      zoomResetTip: '点击重置缩放 (Ctrl+0)',
      translateTip: '网页全文翻译 / 恢复原文 (Alt+T，默认关闭需在设置开启)',
      readerTip: '阅读模式 (Alt+R)',
      bookmarkStarTip: '收藏 / 取消收藏此页 (Ctrl+D)',
      extStripTip: 'Chrome 扩展工具栏',
      verticalTabsTip: '切换垂直/水平标签栏 (Ctrl+Shift+V)',
      splitViewTip: '开启/关闭双屏分屏浏览 (Ctrl+Shift+E)',
      screenshotTip: '截屏与标注工具 (Ctrl+Shift+S)',
      downloadsTip: '下载管理 (Ctrl+J)',
      devtoolsTip: '开发者工具 DevTools (F12)',
      incognitoTip: '新建无痕窗口 (Ctrl+Shift+N)',
      sidebarTip: '侧边栏 (Ctrl+Shift+P)',
      settingsTip: '浏览器设置、语言与主题 (Ctrl+,)',
      findPlaceholder: '在当前页面中查找...',
      findPrev: '上一个',
      findNext: '下一个',
      findClose: '关闭查找 (Esc)',
      vtabsSearchPlaceholder: '筛选标签页...',
      vtabsCollapseTip: '折叠 / 展开垂直标签栏',
      vtabsNewBtn: '新建标签页',
      splitPrimary: '主屏',
      splitSecondary: '副屏',
      splitSwap: '⇄ 互换',
      splitSwapTip: '左右互换分屏',
      splitOrient: '◫ 方向',
      splitOrientTip: '切换左右/上下分屏',
      splitExit: '✕ 退出',
      splitExitTip: '退出分屏',
      splitDividerTip: '拖动调整分屏比例',
      drawerCloseTip: '收起侧边栏',
      allBookmarks: '全部书签 ▸',
      confirm: '确定',
      cancel: '取消',
      save: '保存',
      delete: '删除',
      remove: '移除',
      add: '添加',
      close: '关闭',
      open: '打开',
      folder: '文件夹',

      // Sidebar Panel Titles & Rail Tooltips
      panel_bookmarks: '⭐ 书签',
      panel_history: '🕒 历史记录',
      panel_downloads: '⬇️ 下载管理',
      panel_passwords: '🔐 密码管理器',
      panel_extensions: '🧩 扩展程序',
      panel_shield: '🛡️ 广告与追踪防护',
      panel_sync: '☁️ 同步',
      panel_notes: '📝 便签',
      panel_reading: '📚 阅读清单',
      panel_webpanels: '🌐 网页应用',
      rail_bookmarks: '书签',
      rail_history: '历史记录',
      rail_downloads: '下载管理',
      rail_passwords: '密码管理器',
      rail_extensions: '扩展程序',
      rail_shield: '广告与追踪防护',
      rail_sync: '同步',
      rail_notes: '便签',
      rail_reading: '阅读清单',
      rail_webpanels: '网页应用',

      // New Tab Page
      ntIncognitoSuffix: ' · 🕶 无痕模式',
      ntSearchPlaceholder: '搜索或输入网址',
      ntSearchBtn: '搜索',
      ntShieldStat: '🛡️ 广告拦截',
      ntShieldOn: '已开启',
      ntShieldOff: '已暂停',
      ntBookmarksStat: '⭐ 书签收藏',
      ntExtensionsStat: '🧩 已启用扩展',
      ntProfileStat: '👤 当前配置',
      ntAddShortcut: '添加快捷网站',
      ntRemoveShortcutTip: '移除快捷方式',
      ntFooterBrand: 'JOVQO Browser v1.0 · 星云蓝紫',
      ntFooterAuthor: '作者：JOVQO',
      ntFooterSettings: '设置',
      ntAddModalTitle: '添加快捷方式',
      ntAddModalName: '网站名称',
      ntAddModalNamePh: '例如：百度',
      ntAddModalUrl: '网址 URL',

      // Reader Mode
      rdBack: '← 返回原网页',
      rdThemePine: '🌲 深绿',
      rdThemePaper: '📄 纸色',
      rdThemeSepia: '📜 护眼',
      rdThemeNight: '🌙 深夜',
      rdSerif: '衬线体',
      rdSans: '无衬线',
      rdTtsStart: '🔊 语音朗读',
      rdTtsStop: '⏹ 停止朗读',
      rdSaveRl: '📚 加入稍后阅读',
      rdMetaWords: '约 {n} 字 · 预计阅读 {m} 分钟',
      rdMetaAuthor: ' · 作者 {a}',
      rdTtsUnsupported: '当前系统不支持语音合成',
      rdSavedRlToast: '已添加到阅读清单',

      // Settings Nav
      setNavAppearance: '🎨 外观',
      setNavSearch: '🔍 搜索引擎',
      setNavPrivacy: '🛡️ 隐私与安全',
      setNavGestures: '✨ 鼠标手势与快捷键',
      setNavTranslate: '🌐 翻译',
      setNavExtensions: '🧩 扩展程序',
      setNavProfiles: '👥 配置文件',
      setNavSync: '☁️ 同步',
      setNavAbout: '🪐 关于 JOVQO',

      // Settings: Appearance & Language
      setLangCardTitle: '界面语言 / Interface Language',
      setLangLabel: '浏览器显示语言',
      setLangDesc: '切换后立即生效',
      setThemeCardTitle: '主题外观',
      themePineGold: '深绿',
      themeObsidianGold: '曜石黑',
      themeFrostedPine: '浅色',
      themeAmberForest: '深林',
      themeAuroraJade: '翡翠',
      themeNebulaViolet: '星云蓝紫 (默认)',
      setWallpaperLabel: '新标签页壁纸',
      setWallpaperDesc: '蓝紫星空渐变背景，仅新标签页显示',
      wpNone: '无壁纸',
      wpNebula: '星云',
      wpAuroraViolet: '极光紫',
      wpDeepSpace: '深空',
      wpTwilight: '暮光',
      wpCustom: '自定义照片',
      wpPickBtn: '选择本地图片',
      wpCustomCurrent: '当前照片：{name}',
      toastWpSet: '壁纸已更新',
      toastWpFail: '壁纸设置失败',
      setBlurLabel: '界面模糊半径 ({n}px)',
      setBlurDesc: '实时调节工具栏与侧边栏的模糊质感',
      setOpacityLabel: '界面透明度 ({n}%)',
      setOpacityDesc: '数值越低，背景透出越多',
      setTabLayoutLabel: '标签栏布局模式',
      setTabLayoutDesc: '选择标签栏显示位置',
      setTabH: '顶部水平标签',
      setTabV: '左侧垂直标签',
      setBmBarLabel: '显示书签栏',
      setBmBarDesc: '快捷键 Ctrl+Shift+B 快速开关',
      setRestoreLabel: '启动时恢复上次打开的标签页与分组',
      setRestoreDesc: '自动保存会话与固定标签',

      // Settings: Search
      setSearchTitle: '搜索引擎',
      setSuggestLabel: '启用地址栏在线搜索联想（默认关闭）',
      setSuggestDesc: '关闭时不会向搜索引擎发送联想请求，仅匹配本地书签与历史记录',
      setSearchHint: '在地址栏输入 @关键词 空格 搜索词（例如 @bd 天气 或 @bili 音乐）可直接用对应引擎搜索。',
      setDefaultTag: '(默认)',
      setMakeDefault: '设为默认',
      seNamePh: '引擎名称',
      seKwPh: '关键词',
      seUrlPh: '搜索 URL，用 {q} 代替关键词',
      seInvalidToast: '请输入名称及包含 {q} 的搜索链接',
      toastSuggestOn: '已开启在线搜索联想',
      toastSuggestOff: '已关闭在线搜索联想',

      // Settings: Privacy & Unified Policy
      setOutboundTitle: '外部服务（默认全部关闭）',
      setOutboundSuggestLabel: '地址栏在线搜索联想',
      setOutboundSuggestDesc: '关闭状态下不向搜索引擎发送任何联想请求',
      setOutboundTransLabel: '外部网页与划词翻译服务',
      setOutboundTransDesc: '关闭状态下不向 Google / MyMemory / 自定义翻译 API 发送任何文本',
      setOutboundSyncLabel: '云端网络同步（WebDAV）',
      setOutboundSyncDesc: '关闭状态下禁止向远端 WebDAV 发起网络同步请求（本地目录与离线快照不受影响）',
      setPrivacyPolicyTitle: '隐私说明',
      setPrivacyPolicyBody: '• 默认外联状态：所有可选外部服务（搜索联想、外部翻译、云端网络同步）默认关闭，软件不收集遥测、统计或崩溃数据，仅访问用户打开的网页。\n• 本地存储：书签、历史、配置与 AES-256-GCM 加密密码库仅保存在本机。\n• 第三方服务：仅在用户主动搜索或手动开启对应开关后，才向所选引擎/翻译接口/用户自备 WebDAV 发起请求。\n• 撤销与清理：可随时在本页关闭开关、一键清理浏览数据，或直接删除本地配置目录。完整条款见随包附带的 PRIVACY.md。',
      setShieldTitle: '广告拦截与隐私',
      setAdblockLabel: '广告与弹窗拦截',
      setAdblockDesc: '拦截广告网络与挖矿脚本，并过滤页面广告元素',
      setTrackerLabel: '跨站追踪器与 Referer 隐私保护',
      setTrackerDesc: '拦截第三方追踪脚本，并限制跨站 Referer 信息',
      setDntLabel: '发送 Do-Not-Track (DNT) 与 Global Privacy Control (GPC)',
      setDntDesc: '向网站声明拒绝数据追踪与出售',
      setHttpsLabel: '自动升级为 HTTPS 安全连接',
      setHttpsDesc: '访问非本地 HTTP 站点时优先尝试 HTTPS 加密连接',
      setClearDataLabel: '清除浏览数据',
      setClearDataDesc: '立即清理当前配置文件的 Cookies、缓存、本地存储与历史记录',
      setClearCacheBtn: '仅清缓存',
      setClearAllBtn: '清除全部数据',

      // Settings: Gestures & Shortcuts
      setGesturesTitle: '鼠标手势（网页中按住右键拖动）',
      setGesturesEnableLabel: '启用鼠标手势',
      setGesturesEnableDesc: '按住鼠标右键拖动触发操作，单击右键仍打开菜单',
      setShortcutsTitle: '快捷键',
      g_back: '后退', g_forward: '前进', g_newTab: '新建标签页', g_closeTab: '关闭当前标签',
      g_reopenTab: '恢复关闭的标签', g_reload: '刷新页面', g_scrollTop: '回到顶部',
      g_scrollBottom: '滚到底部', g_nextTab: '下一个标签', g_prevTab: '上一个标签',
      sc_newTab: '新建标签页', sc_closeTab: '关闭标签页', sc_reopenTab: '恢复关闭的标签',
      sc_focusOmnibox: '聚焦地址栏', sc_reload: '刷新页面', sc_findInPage: '页内查找',
      sc_bookmarkPage: '收藏当前页面', sc_toggleBookmarksBar: '显示/隐藏书签栏',
      sc_openHistory: '历史记录', sc_openDownloads: '下载管理', sc_newIncognito: '新建无痕窗口',
      sc_toggleVerticalTabs: '切换垂直/水平标签', sc_toggleSplitView: '切换双屏分屏',
      sc_toggleSidebar: '展开/收起侧边栏', sc_toggleReaderMode: '阅读模式',
      sc_translatePage: '网页全文翻译', sc_screenshotMenu: '截屏与标注', sc_toggleDevTools: '开发者工具 DevTools',

      // Settings: Translate
      setTransTitle: '网页翻译',
      setTransEnableLabel: '启用外部翻译服务（默认关闭）',
      setTransEnableDesc: '开启后会将网页或选中文本发送至翻译服务；关闭时不发送',
      setTransProviderLabel: '翻译服务提供商',
      setTransProviderDesc: '选择翻译服务，或使用自定义 API',
      setTransProvGoogle: 'Google Translate（需开启外联）',
      setTransProvMyMemory: 'MyMemory（备用引擎，需开启外联）',
      setTransProvCustom: '自定义 AI / OpenAI 兼容 API',
      setTransTargetLabel: '默认目标语言',
      setTransCustomTitle: '自定义 AI 翻译 API（可选）',
      setTransUrlPh: 'API Endpoint，例如 https://api.openai.com/v1/chat/completions',
      setTransKeyPh: 'API Key (Bearer Token)',
      setTransModelPh: '模型名称，如 gpt-4o-mini',
      setTransSaveBtn: '保存翻译配置',
      toastTransSaved: '翻译设置已保存',
      toastTransOn: '已开启外部翻译服务',
      toastTransOff: '已关闭外部翻译服务',

      // Settings: Extension Compatibility Matrix (Empirical Truth)
      setExtCompatTitle: 'Chrome 扩展兼容性',
      setExtCompatIntro: '当前版本支持的扩展能力如下：',
      setExtOpenPanelBtn: '打开扩展管理',
      extCompatRows: [
        ['Manifest V3 (MV3)', '✅ 支持', '支持解压目录、.zip 与 .crx (CRX2/CRX3) 离线安装，支持 content_scripts、background.service_worker、action.default_popup'],
        ['Manifest V2 (MV2)', '⚠️ 有限兼容（已弃用）', '可加载基础 MV2 扩展（含 Chromium 弃用警告），但不保证复杂阻塞式拦截或旧版 Chrome 专属扩展'],
        ['Chrome 网上应用店一键安装', '❌ 不支持', 'Electron 不含 Google 商店专有安装/自动更新协议，请先离线下载 .crx/.zip 或解压目录后本地导入'],
        ['支持的 Chrome API', '✅ 支持', 'chrome.storage、chrome.runtime、chrome.tabs（基础）、chrome.action、chrome.scripting、chrome.alarms、chrome.i18n、chrome.webRequest（非阻塞）'],
        ['不支持的 API', '❌ 不支持', 'chrome.sidePanel、chrome.identity、chrome.bookmarks、chrome.history、chrome.declarativeNetRequest、chrome.notifications、chrome.contextMenus、chrome.cookies、无痕窗口扩展'],
        ['错误处理', '🛡️ 隔离处理', '缺少 manifest.json、损坏的 .crx/.zip 或加载报错时，仅拒绝该扩展并在卡片显示具体错误，不会影响浏览器与其他扩展运行']
      ],

      // Settings: Profiles
      setProfTitle: '配置文件',
      setProfCurrent: '当前窗口',
      setProfPartSub: '各配置文件的 Cookie、缓存、书签、密码与扩展相互隔离',
      setProfOpenWin: '在新窗口打开',
      setProfNamePh: '输入新配置文件名称（如：工作 / 个人）',
      setProfCreateBtn: '创建新配置',
      toastProfCreated: '已创建配置文件：{name}',

      // Settings: Sync
      setSyncTitle: '同步',
      setSyncStatusPrefix: '状态：',
      setSyncStatusNever: '未同步',
      setSyncEnableLabel: '启用云端网络同步（WebDAV，默认关闭）',
      setSyncEnableDesc: '关闭时禁止向远端服务器发起同步请求；本地目录与离线加密快照可随时使用',
      setSyncModeLabel: '同步方式',
      setSyncModeDesc: '支持本地/网盘同步文件夹、WebDAV (坚果云/Nextcloud)',
      setSyncModeLocal: '本地 / 网盘同步文件夹（不联网）',
      setSyncModeWebdav: 'WebDAV 服务器（需开启云端同步）',
      setSyncFolderPh: '同步目录路径（留空则使用默认同步目录）',
      setSyncPickBtn: '选择目录',
      setSyncWebdavUrlPh: 'WebDAV 地址（如 https://dav.jianguoyun.com/dav/jovqo）',
      setSyncWebdavUserPh: 'WebDAV 用户名',
      setSyncWebdavPassPh: 'WebDAV 应用密码',
      setSyncPassPh: '同步加密口令（建议设置）',
      setSyncSaveRunBtn: '保存并同步',
      setSyncExportBtn: '导出同步文件',
      setSyncImportBtn: '导入同步文件',

      // Settings: About
      aboutHeading: 'JOVQO Browser',
      aboutSub: 'JOVQO（木星之意）出品',
      aboutDesc: 'JOVQO Browser 是一款基于 Chromium 的桌面浏览器，支持标签分组、垂直标签、分屏、广告与追踪拦截、密码管理器、Chrome 扩展、网页翻译、阅读模式、截图标注、鼠标手势、多配置文件与端到端加密同步。采用 MIT 协议开源。',
      aboutVer: '版本',
      aboutCopyright: '© 2026 JOVQO',
      otaCheckBtn: '检查更新',
      otaChecking: '正在检查更新…',
      otaLatest: '已是最新版本',
      otaNoRelease: '暂无已发布的版本',
      otaCheckFailed: '检查更新失败，请稍后再试',
      otaNewVersion: '发现新版本',
      otaNotes: '更新日志',
      otaConfirmBtn: '下载并更新',
      otaCancelBtn: '取消',
      otaConfirmHint: '更新包会先校验 SHA-256，校验通过才会替换当前版本；旧版本会备份，失败自动回滚。确认后浏览器将重启。',
      otaDownloading: '正在下载并校验…',
      otaChecksumFailed: '校验失败，更新包已删除，未做任何更改',
      otaApplyFailed: '更新失败，未做任何更改',
      otaRestarting: '校验通过，正在重启并更新…',
      otaStageChecking: '检查更新',
      otaStageDownloading: '下载',
      otaStageVerifying: '校验',
      otaStageBackingUp: '备份',
      otaStageInstalling: '安装',
      otaStageDone: '完成',
      otaRemaining: '剩余',
      otaCancelling: '正在取消…',
      otaCancelled: '已取消下载，未做任何更改，可重新下载',
      otaFailed: '更新失败，未做任何更改',
      otaDoneRestart: '更新完成 v{v}，正在重启…',
      otaBackgroundHint: '下载在后台进行，离开此页不会中断',

      // Sidebar Panels Detailed
      bmSearchPh: '搜索书签或文件夹...',
      bmAddCur: '＋收藏',
      bmImport: '导入 HTML',
      bmExport: '导出 HTML',
      bmEmpty: '暂无匹配书签',
      bmFolderDefault: '书签栏',
      bmInternalWarn: '当前为浏览器内部页面，请先访问网页',
      bmAddedToast: '已添加到书签栏',
      bmRemovedToast: '已取消收藏',
      hisSearchPh: '搜索历史标题或网址...',
      hisClearBtn: '清空',
      hisEmpty: '暂无浏览历史',
      dlCountLabel: '共 {n} 条下载记录',
      dlClearBtn: '清理已完成',
      dlEmpty: '暂无下载任务',
      dlDone: '已完成',
      dlPaused: '已暂停',
      dlCancelled: '已取消',
      dlPause: '暂停',
      dlResume: '继续',
      pwLockedTitle: '密码管理器已锁定',
      pwLockedDesc: '输入主密码以解锁',
      pwUnlockPh: '输入主密码...',
      pwUnlockBtn: '解锁',
      pwWrongMaster: '主密码错误',
      pwSearchPh: '搜索网站或用户名...',
      pwAddBtn: '＋新增',
      pwGenTitle: '⚡ 密码生成器',
      pwGenBtn: '生成并复制',
      pwGenPh: '点击生成 18 位随机密码',
      pwGenToast: '已生成密码并复制到剪贴板',
      pwMasterEdit: '修改/清除主密码',
      pwMasterSet: '设置主密码',
      pwLockNow: '立即锁定',
      pwExport: '加密导出',
      pwImport: '导入',
      pwEmpty: '暂无保存的密码（登录网页时自动提醒保存）',
      pwUserLabel: '账号：',
      pwCopyUser: '复制账号',
      pwCopyPass: '复制密码',
      pwCopiedUser: '已复制用户名',
      pwCopiedPass: '已复制密码',
      pwAddModalTitle: '保存密码',
      pwOriginPh: '网站 Origin，如 https://www.baidu.com',
      pwTitlePh: '备注名称',
      pwUserPh: '用户名 / 邮箱',
      pwPassPh: '密码',
      pwMasterModalEditTitle: '修改主密码（留空新密码可取消锁定）',
      pwMasterModalSetTitle: '设置主密码',
      pwCurMasterPh: '输入当前主密码',
      pwNewMasterPh: '输入新的主密码',
      pwMasterSetToast: '主密码已启用 (scrypt + AES-256-GCM)',
      pwMasterClearToast: '已切换为设备自动加密模式',
      extLoadDir: '📂 加载解压目录',
      extLoadPkg: '📦 安装 .crx/.zip',
      extHonestNote: '实测支持 MV3 离线目录与 .crx/.zip 安装（MV2 有限兼容，不支持 Chrome 商店一键安装；详见「设置 → 扩展兼容说明」）。',
      extEmpty: '暂未安装扩展',
      extOpenPopup: '打开面板',
      extReload: '重载',
      extLoadErrorPrefix: '加载异常：',
      shPageBlockedLabel: '本页已拦截广告与追踪请求',
      shTotalStats: '累计已拦截 {t} 次 · 内置 {r} 条核心规则',
      shResumeSite: '恢复对 {h} 的防护',
      shPauseSite: '对 {h} 暂停防护',
      shGlobalAd: '全局广告拦截',
      shGlobalTr: '追踪器与 Referer 防护',
      shDomainsTitle: '本页已拦截域名',
      shCustomRulesTitle: '自定义过滤规则（支持 EasyList 语法）',
      shSaveRulesBtn: '保存自定义规则',
      shSavedRulesToast: '已保存 {n} 条自定义过滤规则',
      syCurrentStatus: '当前同步状态',
      syNever: '尚未同步',
      syChannelMode: '通道模式：{m}',
      syRunNow: '☁️ 立即双向同步',
      sySnapshotTitle: '加密同步快照（跨设备离线迁移）',
      sySnapshotPassPh: '加密口令（可选，AES-256-GCM）',
      sySnapshotExp: '导出快照',
      sySnapshotImp: '导入合并',
      syOpenFull: '⚙️ 配置 WebDAV / 同步目录',
      noteNewBtn: '＋ 新建灵感便签',
      noteDefaultTitle: '新便签',
      noteSavedToast: '便签已保存',
      rlAddCur: '＋ 将当前网页加入稍后阅读',
      rlEmpty: '稍后阅读列表为空',
      rlMarkUnread: '标为未读',
      rlMarkRead: '标为已读',
      rlOpenPageWarn: '请先打开一篇网页',
      wpAddBtn: '＋添加',
      wpPlaceholder: '点击上方任意应用，在侧边栏中并行运行网页（如 AI 对话 / 翻译 / 文档）',
      wpAddModalTitle: '固定网页应用到侧边栏',
      wpTitlePh: '应用名称（如 翻译 / 文档）',

      // Omnibox & Modals & Context Menus & Screenshot and Annotation
      omniDirect: '直达网址',
      omniSearch: '搜索',
      omniOpenTarget: '打开目标网页',
      omniSearchWith: '使用 {name} 搜索',
      omniKeywordHint: '使用 {name} 搜索...',
      omniKeywordSub: '输入 @{kw} 空格 关键词',
      omniBookmark: '书签',
      omniHistory: '历史',
      omniSuggest: '建议',
      toastSwitchEngine: '已切换默认搜索引擎：{name}',
      tabCtxUnpin: '取消固定标签',
      tabCtxPin: '📌 固定标签页',
      tabCtxDup: '📑 复制标签页',
      tabCtxUnmute: '🔊 取消静音',
      tabCtxMute: '🔇 静音标签页',
      tabCtxSplit: '◫ 在分屏副屏中打开',
      tabCtxNewGrp: '🗂 加入新建分组...',
      tabCtxMoveGrp: '↳ 移入分组：{name}',
      tabCtxLeaveGrp: '✕ 移出当前分组',
      tabCtxCloseOthers: '关闭其他非固定标签',
      tabCtxCloseRight: '关闭右侧标签',
      tabCtxClose: '关闭此标签页',
      grpCreateTitle: '新建标签页分组',
      grpCreatePh: '分组名称（例如：工作、研发、AI 工具）',
      grpDefaultName: '精选分组',
      grpColorLabel: '分组色彩：',
      grpEditTitle: '编辑标签分组',
      grpColorShort: '颜色',
      grpDissolve: '解散分组',
      grpToggleTip: '点击折叠/展开分组，右键编辑分组',
      profModalTitle: '多配置文件 / 账号多开 / 无痕隐私',
      profModalDesc: '每个配置文件的 Cookie、缓存、历史、书签、密码管理器与扩展相互隔离，可同时打开多个窗口。',
      profCurrentBadge: '当前',
      profIsolatedSub: '独立隔离分区',
      profOpenWinBtn: '打开独立窗口',
      profNewIncognitoBtn: '🕶 新建无痕隐私窗口',
      profManageBtn: '⚙️ 管理与新建配置',
      shotModalTitle: '📸 截图标注',
      shotOptRegion: '区域框选截图',
      shotOptRegionSub: '自由裁剪与标注',
      shotOptVisible: '可视区域截图',
      shotOptVisibleSub: '即刻进入标注',
      shotOptFull: '整页长截图',
      shotOptFullSub: 'CDP 完整页面捕获',
      shotFailed: '截图失败，请重试',
      shotStudioTitle: '📸 截图标注',
      shotCrop: '✂ 框选裁剪',
      shotPen: '✏ 画笔',
      shotRect: '▭ 矩形',
      shotArrow: '➜ 箭头',
      shotMosaic: '▦ 马赛克',
      shotText: 'T 文字',
      shotUndo: '↶ 撤销',
      shotCopy: '📋 复制到剪贴板',
      shotSave: '💾 保存 PNG',
      shotClose: '✕ 关闭',
      shotCopiedToast: '截图已复制到剪贴板',
      shotTextPrompt: '输入要标注的文字：',
      pwPromptTitle: '🔐 保存密码？',
      pwPromptSite: '站点：',
      pwPromptUser: '账号：',
      pwPromptSave: '加密保存',
      pwPromptLater: '暂不'
    },
    en: {
      appTitle: 'JOVQO Browser',
      brandTitle: 'JOVQO Browser — By JOVQO',
      newTab: 'New Tab',
      newTabTip: 'New Tab (Ctrl+T)',
      reopenTabTip: 'Reopen Closed Tab (Ctrl+Shift+T)',
      newGroupTip: 'New Tab Group',
      profilePillTip: 'Profiles and Incognito',
      defaultProfileName: 'Default Profile',
      incognitoBadge: 'Incognito',
      winMin: 'Minimize',
      winMax: 'Maximize / Restore',
      winClose: 'Close Window',
      backTip: 'Back (Alt+Left)',
      forwardTip: 'Forward (Alt+Right)',
      reloadTip: 'Reload / Stop (Ctrl+R)',
      homeTip: 'Home',
      shieldTip: 'Ad and tracker protection',
      engineSwitchTip: 'Switch Default Search Engine',
      omniboxPlaceholder: 'Enter URL, keywords, or use @g / @bd / @w shortcuts...',
      zoomResetTip: 'Click to reset zoom (Ctrl+0)',
      translateTip: 'Translate Page / Restore (Alt+T, OFF by default in Settings)',
      readerTip: 'Reader Mode (Alt+R)',
      bookmarkStarTip: 'Bookmark / Unbookmark Page (Ctrl+D)',
      extStripTip: 'Chrome Extensions Bar',
      verticalTabsTip: 'Toggle Vertical / Horizontal Tabs (Ctrl+Shift+V)',
      splitViewTip: 'Toggle Dual Split View (Ctrl+Shift+E)',
      screenshotTip: 'Screenshot and annotation (Ctrl+Shift+S)',
      downloadsTip: 'Downloads (Ctrl+J)',
      devtoolsTip: 'Developer Tools (F12)',
      incognitoTip: 'New Private Window (Ctrl+Shift+N)',
      sidebarTip: 'Sidebar (Ctrl+Shift+P)',
      settingsTip: 'Settings, Language & Themes (Ctrl+,)',
      findPlaceholder: 'Find in page...',
      findPrev: 'Prev',
      findNext: 'Next',
      findClose: 'Close Find (Esc)',
      vtabsSearchPlaceholder: 'Filter tabs...',
      vtabsCollapseTip: 'Collapse / Expand Vertical Tabs',
      vtabsNewBtn: 'New Tab',
      splitPrimary: 'Primary',
      splitSecondary: 'Secondary',
      splitSwap: '⇄ Swap',
      splitSwapTip: 'Swap Split Panes',
      splitOrient: '◫ Layout',
      splitOrientTip: 'Toggle Horizontal / Vertical Split',
      splitExit: '✕ Exit',
      splitExitTip: 'Exit Split View',
      splitDividerTip: 'Drag to resize split panes',
      drawerCloseTip: 'Close Sidebar',
      allBookmarks: 'All Bookmarks ▸',
      confirm: 'Confirm',
      cancel: 'Cancel',
      save: 'Save',
      delete: 'Delete',
      remove: 'Remove',
      add: 'Add',
      close: 'Close',
      open: 'Open',
      folder: 'Folder',

      // Sidebar Panel Titles & Rail Tooltips
      panel_bookmarks: '⭐ Bookmarks',
      panel_history: '🕒 History',
      panel_downloads: '⬇️ Downloads',
      panel_passwords: '🔐 Password Manager',
      panel_extensions: '🧩 Extensions',
      panel_shield: '🛡️ Ad and Tracker Protection',
      panel_sync: '☁️ Sync',
      panel_notes: '📝 Quick Notes',
      panel_reading: '📚 Reading List',
      panel_webpanels: '🌐 Web Apps',
      rail_bookmarks: 'Bookmarks',
      rail_history: 'History',
      rail_downloads: 'Downloads',
      rail_passwords: 'Password Manager',
      rail_extensions: 'Extensions',
      rail_shield: 'Ad and Tracker Protection',
      rail_sync: 'Sync',
      rail_notes: 'Quick Notes',
      rail_reading: 'Reading List',
      rail_webpanels: 'Web Apps',

      // New Tab Page
      ntIncognitoSuffix: ' · 🕶 Incognito',
      ntSearchPlaceholder: 'Search or enter a URL',
      ntSearchBtn: 'Search',
      ntShieldStat: '🛡️ Ad Blocking',
      ntShieldOn: 'Active',
      ntShieldOff: 'Paused',
      ntBookmarksStat: '⭐ Bookmarks',
      ntExtensionsStat: '🧩 Active Extensions',
      ntProfileStat: '👤 Profile',
      ntAddShortcut: 'Add Shortcut',
      ntRemoveShortcutTip: 'Remove shortcut',
      ntFooterBrand: 'JOVQO Browser v1.0 · Nebula Violet',
      ntFooterAuthor: 'Author: JOVQO',
      ntFooterSettings: 'Settings',
      ntAddModalTitle: 'Add Shortcut',
      ntAddModalName: 'Site Name',
      ntAddModalNamePh: 'e.g. Baidu',
      ntAddModalUrl: 'Website URL',

      // Reader Mode
      rdBack: '← Back to Page',
      rdThemePine: '🌲 Green',
      rdThemePaper: '📄 Paper',
      rdThemeSepia: '📜 Sepia',
      rdThemeNight: '🌙 Night',
      rdSerif: 'Serif',
      rdSans: 'Sans',
      rdTtsStart: '🔊 Read Aloud',
      rdTtsStop: '⏹ Stop Reading',
      rdSaveRl: '📚 Save to Reading List',
      rdMetaWords: '{n} chars · ~{m} min read',
      rdMetaAuthor: ' · By {a}',
      rdTtsUnsupported: 'Speech synthesis is not supported on this system',
      rdSavedRlToast: 'Added to Reading List',

      // Settings Nav
      setNavAppearance: '🎨 Appearance',
      setNavSearch: '🔍 Search Engines',
      setNavPrivacy: '🛡️ Privacy and Security',
      setNavGestures: '✨ Gestures & Shortcuts',
      setNavTranslate: '🌐 Translation',
      setNavExtensions: '🧩 Extensions',
      setNavProfiles: '👥 Profiles',
      setNavSync: '☁️ Sync',
      setNavAbout: '🪐 About JOVQO',

      // Settings: Appearance & Language
      setLangCardTitle: 'Interface Language / 界面语言',
      setLangLabel: 'Display Language',
      setLangDesc: 'Applies immediately',
      setThemeCardTitle: 'Appearance',
      themePineGold: 'Deep Green',
      themeObsidianGold: 'Obsidian',
      themeFrostedPine: 'Light',
      themeAmberForest: 'Forest',
      themeAuroraJade: 'Jade',
      themeNebulaViolet: 'Nebula Violet (Default)',
      setWallpaperLabel: 'New Tab Wallpaper',
      setWallpaperDesc: 'Blue-violet starfield gradients, new tab page only',
      wpNone: 'None',
      wpNebula: 'Nebula',
      wpAuroraViolet: 'Aurora Violet',
      wpDeepSpace: 'Deep Space',
      wpTwilight: 'Twilight',
      wpCustom: 'Custom Photo',
      wpPickBtn: 'Choose Local Photo',
      wpCustomCurrent: 'Current photo: {name}',
      toastWpSet: 'Wallpaper updated',
      toastWpFail: 'Failed to set wallpaper',
      setBlurLabel: 'Interface Blur Radius ({n}px)',
      setBlurDesc: 'Adjust blur across toolbars and sidebars in real time',
      setOpacityLabel: 'Interface Opacity ({n}%)',
      setOpacityDesc: 'Lower values let more of the background show through',
      setTabLayoutLabel: 'Tab Bar Layout',
      setTabLayoutDesc: 'Choose where the tab bar appears',
      setTabH: 'Horizontal Tabs',
      setTabV: 'Vertical Tabs',
      setBmBarLabel: 'Show Bookmarks Bar',
      setBmBarDesc: 'Quick toggle shortcut: Ctrl+Shift+B',
      setRestoreLabel: 'Restore Previous Tabs & Groups on Startup',
      setRestoreDesc: 'Automatically preserve open tabs, groups, and pinned tabs',

      // Settings: Search
      setSearchTitle: 'Search Engines',
      setSuggestLabel: 'Enable Online Search Suggestions (OFF by Default)',
      setSuggestDesc: 'When off, no suggestions are requested from search engines; only local bookmarks and history are matched',
      setSearchHint: 'Type @keyword <space> query in the address bar (e.g. @g electron or @w jupiter) to search directly.',
      setDefaultTag: '(Default)',
      setMakeDefault: 'Set Default',
      seNamePh: 'Engine Name',
      seKwPh: 'Keyword',
      seUrlPh: 'Search URL with {q} placeholder',
      seInvalidToast: 'Please enter a name and a search URL containing {q}',
      toastSuggestOn: 'Online search suggestions enabled',
      toastSuggestOff: 'Online search suggestions turned off',

      // Settings: Privacy & Unified Policy
      setOutboundTitle: 'External Services (All Off by Default)',
      setOutboundSuggestLabel: 'Online Search Suggestions',
      setOutboundSuggestDesc: 'No suggestion requests are sent when off',
      setOutboundTransLabel: 'Page and Selection Translation',
      setOutboundTransDesc: 'No text is sent to translation services when off',
      setOutboundSyncLabel: 'Sync (WebDAV)',
      setOutboundSyncDesc: 'No WebDAV sync requests are sent when off (local folder sync still works)',
      setPrivacyPolicyTitle: 'Privacy Statement',
      setPrivacyPolicyBody: '• Default Outbound State: All optional external services (Search Suggestions, Translation, Cloud Sync) are OFF by default. No telemetry, analytics, or crash data is collected; the browser only connects to sites you visit.\n• Local Storage: Bookmarks, history, settings, and the encrypted password manager are stored only on this device.\n• Third-Party Services: External endpoints are contacted ONLY when you actively search or manually opt in to a feature.\n• Controls & Revocation: Toggle any service OFF at any time here, clear browsing data in one click, or delete your local profile directory. Full details in PRIVACY.md.',
      setShieldTitle: 'Ad Blocking and Privacy',
      setAdblockLabel: 'Global Ad & Popup Blocker (Chromium WebRequest)',
      setAdblockDesc: 'Blocks ad networks and cryptominers before download and injects cosmetic CSS',
      setTrackerLabel: 'Cross-Site Tracker & Referer Protection',
      setTrackerDesc: 'Blocks third-party analytics trackers and trims cross-origin Referer headers',
      setDntLabel: 'Send Do-Not-Track (DNT) & Global Privacy Control (GPC)',
      setDntDesc: 'Signals privacy preference against cross-site tracking and data sale',
      setHttpsLabel: 'Upgrade Non-Local HTTP to HTTPS Automatically',
      setHttpsDesc: 'Attempts encrypted HTTPS connections for external HTTP links',
      setClearDataLabel: 'Clear Browsing Privacy Data',
      setClearDataDesc: 'Immediately wipe cookies, cache, storage, and history for the active profile',
      setClearCacheBtn: 'Clear Cache Only',
      setClearAllBtn: 'Clear All Privacy Data',

      // Settings: Gestures & Shortcuts
      setGesturesTitle: 'Mouse Gestures (Hold Right-Click & Drag)',
      setGesturesEnableLabel: 'Enable Mouse Gestures',
      setGesturesEnableDesc: 'Hold right mouse button and draw a direction stroke; single right-click still opens context menu',
      setShortcutsTitle: 'Keyboard Shortcuts Reference',
      g_back: 'Back', g_forward: 'Forward', g_newTab: 'New Tab', g_closeTab: 'Close Tab',
      g_reopenTab: 'Reopen Closed Tab', g_reload: 'Reload Page', g_scrollTop: 'Scroll to Top',
      g_scrollBottom: 'Scroll to Bottom', g_nextTab: 'Next Tab', g_prevTab: 'Previous Tab',
      sc_newTab: 'New Tab', sc_closeTab: 'Close Tab', sc_reopenTab: 'Reopen Closed Tab',
      sc_focusOmnibox: 'Focus Address Bar', sc_reload: 'Reload Page', sc_findInPage: 'Find in Page',
      sc_bookmarkPage: 'Bookmark Page', sc_toggleBookmarksBar: 'Toggle Bookmarks Bar',
      sc_openHistory: 'Open History', sc_openDownloads: 'Open Downloads', sc_newIncognito: 'New Private Window',
      sc_toggleVerticalTabs: 'Toggle Vertical Tabs', sc_toggleSplitView: 'Toggle Split View',
      sc_toggleSidebar: 'Toggle Sidebar', sc_toggleReaderMode: 'Reader Mode',
      sc_translatePage: 'Translate Page', sc_screenshotMenu: 'Screenshot and Annotation', sc_toggleDevTools: 'Developer Tools',

      // Settings: Translate
      setTransTitle: 'Page & Selection Translation Engine',
      setTransEnableLabel: 'Enable External Translation Service (OFF by Default)',
      setTransEnableDesc: 'Text is sent to translation services only when this is on',
      setTransProviderLabel: 'Translation Provider',
      setTransProviderDesc: 'Supports public translation endpoints or your own OpenAI-compatible API',
      setTransProvGoogle: 'Google Translate (Requires Opt-In)',
      setTransProvMyMemory: 'MyMemory (Fallback, Requires Opt-In)',
      setTransProvCustom: 'Custom AI / OpenAI-Compatible API',
      setTransTargetLabel: 'Default Target Language',
      setTransCustomTitle: 'Custom AI Translation API (Optional)',
      setTransUrlPh: 'API Endpoint, e.g. https://api.openai.com/v1/chat/completions',
      setTransKeyPh: 'API Key (Bearer Token)',
      setTransModelPh: 'Model name, e.g. gpt-4o-mini',
      setTransSaveBtn: 'Save Translation Settings',
      toastTransSaved: 'Translation settings saved',
      toastTransOn: 'External translation service enabled',
      toastTransOff: 'External translation turned off',

      // Settings: Extension Compatibility Matrix (Empirical Truth)
      setExtCompatTitle: 'Chrome Extension Compatibility',
      setExtCompatIntro: 'Every capability below has been empirically tested on Electron 45.8.2 / Chromium 156. Unverified capabilities are explicitly excluded:',
      setExtOpenPanelBtn: 'Open Extensions Manager Panel',
      extCompatRows: [
        ['Manifest V3 (MV3)', '✅ Verified Supported', 'Supports unpacked folders, .zip, and .crx (CRX2/CRX3) local install; supports content_scripts, background.service_worker, and action.default_popup'],
        ['Manifest V2 (MV2)', '⚠️ Limited / Deprecated', 'Basic MV2 unpacked extensions still load with Chromium deprecation warning; complex blocking hooks or Chrome-only MV2 extensions are NOT guaranteed'],
        ['Chrome Web Store 1-Click Install', '❌ Not Supported', 'Electron does not include proprietary Google Web Store install/update bindings; download .crx/.zip or unpacked folder locally to install'],
        ['Verified Chrome APIs', '✅ Verified Available', 'chrome.storage, chrome.runtime, chrome.tabs (basic), chrome.action, chrome.scripting, chrome.alarms, chrome.i18n, chrome.webRequest (non-blocking)'],
        ['Unsupported Chrome APIs', '❌ Not Available', 'chrome.sidePanel, chrome.identity, chrome.bookmarks, chrome.history, chrome.declarativeNetRequest, chrome.notifications, chrome.contextMenus, chrome.cookies, Incognito extensions'],
        ['Failure Degradation & Errors', '🛡️ Isolated Fallback', 'Missing manifest.json, corrupted .crx/.zip, or load failures reject cleanly with explicit error messages without affecting browser stability or other extensions']
      ],

      // Settings: Profiles
      setProfTitle: 'Profiles',
      setProfCurrent: 'Active Window',
      setProfPartSub: 'Isolated Chromium Partition: persist:jovqo_{id}',
      setProfOpenWin: 'Launch Separate Window',
      setProfNamePh: 'New profile name (e.g. Work / Dev / Research)',
      setProfCreateBtn: 'Create Profile',
      toastProfCreated: 'Created isolated profile: {name}',

      // Settings: Sync
      setSyncTitle: 'End-to-End Encrypted Sync Center (AES-256-GCM)',
      setSyncStatusPrefix: 'Status: ',
      setSyncStatusNever: 'Not synced yet',
      setSyncEnableLabel: 'Enable Cloud Network Sync (WebDAV, OFF by Default)',
      setSyncEnableDesc: 'No sync requests are sent when off; local folder sync still works',
      setSyncModeLabel: 'Sync Transport Mode',
      setSyncModeDesc: 'Choose a local/cloud-drive folder or a WebDAV server',
      setSyncModeLocal: 'Local / Cloud-Drive Folder (Offline)',
      setSyncModeWebdav: 'WebDAV Server (Requires Cloud Sync ON)',
      setSyncFolderPh: 'Local sync folder path (leave blank for default folder)',
      setSyncPickBtn: 'Browse Folder',
      setSyncWebdavUrlPh: 'WebDAV URL (e.g. https://cloud.example.com/remote.php/dav/files/user/jovqo)',
      setSyncWebdavUserPh: 'WebDAV Username',
      setSyncWebdavPassPh: 'WebDAV App Password',
      setSyncPassPh: 'E2EE Passphrase (Recommended for AES-256-GCM encryption)',
      setSyncSaveRunBtn: 'Save & Sync Now',
      setSyncExportBtn: 'Export Sync File',
      setSyncImportBtn: 'Import Sync File',

      // Settings: About
      aboutHeading: 'JOVQO Browser',
      aboutSub: 'By JOVQO (Jupiter)',
      aboutDesc: 'JOVQO Browser is a desktop browser based on Chromium. It supports tab groups, vertical tabs, split view, ad and tracker blocking, a password manager, Chrome extensions, page translation, reader mode, screenshot annotation, mouse gestures, multiple profiles, and end-to-end encrypted sync. Licensed under MIT.',
      aboutVer: 'Version',
      aboutCopyright: '© 2026 JOVQO',
      otaCheckBtn: 'Check for Updates',
      otaChecking: 'Checking for updates…',
      otaLatest: 'You are on the latest version',
      otaNoRelease: 'No published release yet',
      otaCheckFailed: 'Update check failed; please try again later',
      otaNewVersion: 'New version available',
      otaNotes: 'Release notes',
      otaConfirmBtn: 'Download & Update',
      otaCancelBtn: 'Cancel',
      otaConfirmHint: 'The package is SHA-256 verified before anything is replaced; the current version is backed up and restored automatically on failure. The browser will restart.',
      otaDownloading: 'Downloading and verifying…',
      otaChecksumFailed: 'Verification failed; the package was deleted and nothing was changed',
      otaApplyFailed: 'Update failed; nothing was changed',
      otaRestarting: 'Verified. Restarting to update…',
      otaStageChecking: 'Check',
      otaStageDownloading: 'Download',
      otaStageVerifying: 'Verify',
      otaStageBackingUp: 'Backup',
      otaStageInstalling: 'Install',
      otaStageDone: 'Done',
      otaRemaining: 'left',
      otaCancelling: 'Cancelling…',
      otaCancelled: 'Download cancelled; nothing was changed. You can retry.',
      otaFailed: 'Update failed; nothing was changed',
      otaDoneRestart: 'Updated to v{v}. Restarting…',
      otaBackgroundHint: 'Download continues in the background if you leave this page',

      // Sidebar Panels Detailed
      bmSearchPh: 'Search bookmarks or folders...',
      bmAddCur: '+ Add',
      bmImport: 'Import HTML',
      bmExport: 'Export HTML',
      bmEmpty: 'No matching bookmarks',
      bmFolderDefault: 'Bookmarks Bar',
      bmInternalWarn: 'Internal page cannot be bookmarked',
      bmAddedToast: 'Added to Bookmarks Bar',
      bmRemovedToast: 'Removed from Bookmarks',
      hisSearchPh: 'Search history title or URL...',
      hisClearBtn: 'Clear',
      hisEmpty: 'No browsing history',
      dlCountLabel: '{n} download item(s)',
      dlClearBtn: 'Clear Finished',
      dlEmpty: 'No downloads yet',
      dlDone: 'Completed',
      dlPaused: 'Paused',
      dlCancelled: 'Cancelled',
      dlPause: 'Pause',
      dlResume: 'Resume',
      pwLockedTitle: 'Password Manager Locked',
      pwLockedDesc: 'Enter your master password to unlock AES-256-GCM credentials',
      pwUnlockPh: 'Master password...',
      pwUnlockBtn: 'Unlock',
      pwWrongMaster: 'Incorrect master password',
      pwSearchPh: 'Search website or username...',
      pwAddBtn: '+ New',
      pwGenTitle: '⚡ Strong Password Generator',
      pwGenBtn: 'Generate & Copy',
      pwGenPh: 'Click to generate a 18-char cryptographic password',
      pwGenToast: 'Strong password generated and copied',
      pwMasterEdit: 'Change / Remove Master Password',
      pwMasterSet: 'Set Master Password',
      pwLockNow: 'Lock Now',
      pwExport: 'Export Encrypted',
      pwImport: 'Import',
      pwEmpty: 'No saved passwords yet (prompts automatically on web login)',
      pwUserLabel: 'Account: ',
      pwCopyUser: 'Copy User',
      pwCopyPass: 'Copy Pass',
      pwCopiedUser: 'Username copied',
      pwCopiedPass: 'Password copied',
      pwAddModalTitle: 'Save Encrypted Credential',
      pwOriginPh: 'Site Origin, e.g. https://www.baidu.com',
      pwTitlePh: 'Label / Title',
      pwUserPh: 'Username / Email',
      pwPassPh: 'Password',
      pwMasterModalEditTitle: 'Change Master Password (leave new blank to remove)',
      pwMasterModalSetTitle: 'Set Master Password',
      pwCurMasterPh: 'Current master password',
      pwNewMasterPh: 'New master password',
      pwMasterSetToast: 'Master password enabled (scrypt + AES-256-GCM)',
      pwMasterClearToast: 'Switched to automatic device encryption',
      extLoadDir: '📂 Load Unpacked',
      extLoadPkg: '📦 Install .crx/.zip',
      extHonestNote: 'Verified: MV3 unpacked folders & local .crx/.zip (MV2 deprecated/limited; Chrome Web Store 1-click install not supported — see Settings → Extension Compatibility).',
      extEmpty: 'No extensions installed',
      extOpenPopup: 'Open Popup',
      extReload: 'Reload',
      extLoadErrorPrefix: 'Load error: ',
      shPageBlockedLabel: 'Ads & Trackers Blocked on This Page',
      shTotalStats: '{t} total blocked · {r} built-in rules',
      shResumeSite: 'Resume ad blocking on {h}',
      shPauseSite: 'Pause ad blocking on {h}',
      shGlobalAd: 'Global Ad Blocking',
      shGlobalTr: 'Tracker & Referer Protection',
      shDomainsTitle: 'Blocked Domains on This Page',
      shCustomRulesTitle: 'Custom Filter Rules (EasyList Syntax)',
      shSaveRulesBtn: 'Save Custom Rules',
      shSavedRulesToast: 'Saved {n} custom filter rule(s)',
      syCurrentStatus: 'Current Sync Status',
      syNever: 'Not synced yet',
      syChannelMode: 'Transport mode: {m}',
      syRunNow: '☁️ Sync Now',
      sySnapshotTitle: 'Encrypted Sync Snapshot (Offline Migration)',
      sySnapshotPassPh: 'Encryption passphrase (optional, AES-256-GCM)',
      sySnapshotExp: 'Export Snapshot',
      sySnapshotImp: 'Import & Merge',
      syOpenFull: '⚙️ Configure WebDAV / Folder',
      noteNewBtn: '+ New Note',
      noteDefaultTitle: 'Untitled Note',
      noteSavedToast: 'Note saved',
      rlAddCur: '+ Save Current Page to Reading List',
      rlEmpty: 'Reading list is empty',
      rlMarkUnread: 'Mark Unread',
      rlMarkRead: 'Mark Read',
      rlOpenPageWarn: 'Open a web page first',
      wpAddBtn: '+ Add',
      wpPlaceholder: 'Click any pinned web app above to run it live inside the sidebar',
      wpAddModalTitle: 'Pin Web App to Sidebar',
      wpTitlePh: 'App Name (e.g. Docs / Notes)',

      // Omnibox & Modals & Context Menus & Screenshot and Annotation
      omniDirect: 'URL',
      omniSearch: 'Search',
      omniOpenTarget: 'Navigate to URL',
      omniSearchWith: 'Search with {name}',
      omniKeywordHint: 'Search with {name}...',
      omniKeywordSub: 'Type @{kw} <space> query',
      omniBookmark: 'Bookmark',
      omniHistory: 'History',
      omniSuggest: 'Suggestion',
      toastSwitchEngine: 'Default search engine: {name}',
      tabCtxUnpin: 'Unpin Tab',
      tabCtxPin: '📌 Pin Tab',
      tabCtxDup: '📑 Duplicate Tab',
      tabCtxUnmute: '🔊 Unmute Tab',
      tabCtxMute: '🔇 Mute Tab',
      tabCtxSplit: '◫ Open in Split View',
      tabCtxNewGrp: '🗂 Add to New Group...',
      tabCtxMoveGrp: '↳ Move to Group: {name}',
      tabCtxLeaveGrp: '✕ Remove from Group',
      tabCtxCloseOthers: 'Close Other Unpinned Tabs',
      tabCtxCloseRight: 'Close Tabs to the Right',
      tabCtxClose: 'Close Tab',
      grpCreateTitle: 'Create Tab Group',
      grpCreatePh: 'Group name (e.g. Work, Dev, Research)',
      grpDefaultName: 'Workspace',
      grpColorLabel: 'Group color:',
      grpEditTitle: 'Edit Tab Group',
      grpColorShort: 'Color',
      grpDissolve: 'Ungroup',
      grpToggleTip: 'Click to collapse/expand, right-click to edit',
      profModalTitle: 'Multi-Profile / Multi-Account / Private Mode',
      profModalDesc: 'Each profile runs in an isolated Chromium partition with separate cookies, cache, history, bookmarks, vault, and extensions.',
      profCurrentBadge: 'Current',
      profIsolatedSub: 'Isolated session partition',
      profOpenWinBtn: 'Open Window',
      profNewIncognitoBtn: '🕶 New Private Window',
      profManageBtn: '⚙️ Manage & Create Profiles',
      shotModalTitle: '📸 Screenshot and Annotation',
      shotOptRegion: 'Region Crop',
      shotOptRegionSub: 'Select area & annotate',
      shotOptVisible: 'Visible Viewport',
      shotOptVisibleSub: 'Instant annotate',
      shotOptFull: 'Full Page (CDP)',
      shotOptFullSub: 'Entire scrollable page',
      shotFailed: 'Screenshot failed, please try again',
      shotStudioTitle: '📸 Screenshot and Annotation',
      shotCrop: '✂ Crop',
      shotPen: '✏ Pen',
      shotRect: '▭ Rect',
      shotArrow: '➜ Arrow',
      shotMosaic: '▦ Blur',
      shotText: 'T Text',
      shotUndo: '↶ Undo',
      shotCopy: '📋 Copy',
      shotSave: '💾 Save PNG',
      shotClose: '✕ Close',
      shotCopiedToast: 'Screenshot copied to clipboard',
      shotTextPrompt: 'Enter annotation text:',
      pwPromptTitle: '🔐 Save password?',
      pwPromptSite: 'Site: ',
      pwPromptUser: 'Account: ',
      pwPromptSave: 'Save Encrypted',
      pwPromptLater: 'Not Now'
    }
  };

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'zh-CN';
    document.documentElement.lang = currentLang;
    document.title = t('appTitle');
    applyStaticDOM();
  }

  function getLang() {
    return currentLang;
  }

  function t(key, vars = {}) {
    const val = DICT[currentLang]?.[key] ?? DICT['zh-CN']?.[key] ?? key;
    if (typeof val !== 'string') return val;
    let out = val;
    for (const [k, v] of Object.entries(vars)) {
      out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v ?? ''));
    }
    return out;
  }

  function localizeEngineName(engine) {
    if (!engine) return '';
    if (currentLang === 'en') {
      const map = { bing: 'Bing', baidu: 'Baidu', bilibili: 'Bilibili', zhihu: 'Zhihu' };
      return map[engine.id] || engine.name;
    }
    return engine.name;
  }

  function localizeProfileName(profile) {
    if (!profile) return t('defaultProfileName');
    if (currentLang === 'en' && profile.id === 'default' && /主配置文件/.test(profile.name)) {
      return 'Default Profile';
    }
    return profile.name;
  }

  function localizeExtensionName(ext) {
    if (!ext) return '';
    if (currentLang === 'en') {
      if (ext.name.includes('护眼深色模式')) return 'JOVQO Adaptive Dark Mode';
      if (ext.name.includes('JSON 美化助手')) return 'JOVQO JSON Formatter';
    }
    return ext.name;
  }

  function localizeExtensionDesc(ext) {
    if (!ext) return '';
    if (currentLang === 'en') {
      if (ext.name.includes('护眼深色模式')) return 'Chrome MV3 extension: adaptive dark & warm eye-care filter for web pages';
      if (ext.name.includes('JSON 美化助手')) return 'Chrome MV3 extension: auto-formats raw JSON pages with popup validator';
    }
    return ext.description || ext.chromeId || 'Chrome Extension';
  }

  function localizeBookmark(bm) {
    if (!bm) return bm;
    if (currentLang !== 'en') return bm;
    const titleMap = { '百度': 'Baidu', '谷歌': 'Google', 'Bing 必应': 'Bing', '哔哩哔哩': 'Bilibili', '知乎': 'Zhihu' };
    const folderMap = { '书签栏': 'Bookmarks Bar', '开发工具': 'Developer Tools', '资讯阅读': 'News & Reading', '常用影音': 'Media', '导入书签': 'Imported' };
    return {
      ...bm,
      title: titleMap[bm.title] || bm.title,
      folder: folderMap[bm.folder] || bm.folder
    };
  }

  function localizeSyncStatus(status) {
    if (!status) return t('setSyncStatusNever');
    if (currentLang === 'en') {
      if (status === '未同步') return 'Not synced yet';
      if (status.startsWith('同步成功')) return status.replace('同步成功', 'Synced');
      if (status.startsWith('同步失败')) return status.replace('同步失败', 'Sync failed');
    }
    return status;
  }

  function applyStaticDOM() {
    const setTip = (id, key) => { const el = document.getElementById(id); if (el) el.title = t(key); };
    const setText = (id, key) => { const el = document.getElementById(id); if (el) el.textContent = t(key); };
    const setPh = (id, key) => { const el = document.getElementById(id); if (el) el.placeholder = t(key); };

    setTip('brand-mark', 'brandTitle');
    setTip('btn-new-tab', 'newTabTip');
    setTip('btn-reopen-tab', 'reopenTabTip');
    setTip('btn-new-group', 'newGroupTip');
    setTip('btn-profile-pill', 'profilePillTip');
    setTip('win-min', 'winMin');
    setTip('win-max', 'winMax');
    setTip('win-close', 'winClose');
    setTip('btn-back', 'backTip');
    setTip('btn-forward', 'forwardTip');
    setTip('btn-reload', 'reloadTip');
    setTip('btn-home', 'homeTip');
    setTip('btn-shield', 'shieldTip');
    setTip('btn-engine-switch', 'engineSwitchTip');
    setPh('omnibox-input', 'omniboxPlaceholder');
    setTip('btn-zoom-pill', 'zoomResetTip');
    setTip('btn-translate', 'translateTip');
    setTip('btn-reader', 'readerTip');
    setTip('btn-bookmark-star', 'bookmarkStarTip');
    setTip('ext-strip', 'extStripTip');
    setTip('btn-vertical-tabs', 'verticalTabsTip');
    setTip('btn-split-view', 'splitViewTip');
    setTip('btn-screenshot', 'screenshotTip');
    setTip('btn-downloads', 'downloadsTip');
    setTip('btn-devtools', 'devtoolsTip');
    setTip('btn-incognito', 'incognitoTip');
    setTip('btn-sidebar-toggle', 'sidebarTip');
    setTip('btn-settings', 'settingsTip');
    setPh('find-input', 'findPlaceholder');
    setText('find-prev', 'findPrev');
    setText('find-next', 'findNext');
    setTip('find-close', 'findClose');
    setPh('vtabs-search', 'vtabsSearchPlaceholder');
    setTip('btn-vtabs-collapse', 'vtabsCollapseTip');
    const vNewLabel = document.querySelector('.vtabs-new-label');
    if (vNewLabel) vNewLabel.textContent = t('vtabsNewBtn');

    const pLbl = document.querySelector('#split-hdr-primary span');
    if (pLbl) pLbl.textContent = t('splitPrimary');
    const sLbl = document.querySelector('#split-hdr-secondary span');
    if (sLbl) sLbl.textContent = t('splitSecondary');
    setText('btn-split-swap', 'splitSwap');
    setTip('btn-split-swap', 'splitSwapTip');
    setText('btn-split-orient', 'splitOrient');
    setTip('btn-split-orient', 'splitOrientTip');
    setText('btn-split-close', 'splitExit');
    setTip('btn-split-close', 'splitExitTip');
    setTip('split-divider', 'splitDividerTip');
    setTip('btn-drawer-close', 'drawerCloseTip');

    document.querySelectorAll('#sidebar-rail .rail-btn').forEach(btn => {
      const p = btn.dataset.panel;
      if (p) btn.title = t('rail_' + p);
    });
  }

  return {
    setLang,
    getLang,
    t,
    applyStaticDOM,
    localizeEngineName,
    localizeProfileName,
    localizeExtensionName,
    localizeExtensionDesc,
    localizeBookmark,
    localizeSyncStatus
  };
})();
