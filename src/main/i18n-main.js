const DICT = {
  'zh-CN': {
    winTitle: 'JOVQO Browser',
    winTitleIncognito: 'JOVQO Browser — 无痕隐私窗口',
    internalTitles: {
      'jovqo://newtab': '新标签页',
      'jovqo://settings': '浏览器设置',
      'jovqo://bookmarks': '书签管理',
      'jovqo://history': '历史记录',
      'jovqo://downloads': '下载管理',
      'jovqo://passwords': '密码管理器',
      'jovqo://extensions': '扩展程序',
      'jovqo://sync': '云端数据同步',
      'jovqo://reader': '纯净阅读模式',
      'jovqo://about': '关于 JOVQO Browser'
    },
    ctxOpenNewTab: '在新标签页中打开链接',
    ctxOpenSplit: '在分屏右侧打开链接',
    ctxCopyLink: '复制链接地址',
    ctxCopySel: '复制选中文本',
    ctxSearchSel: '使用默认搜索引擎搜索 "{q}"',
    ctxTranslateSel: '🌐 即时翻译选中文本',
    ctxCut: '剪切',
    ctxCopy: '复制',
    ctxPaste: '粘贴',
    ctxSelectAll: '全选',
    ctxCopyImg: '复制图片地址',
    ctxSaveImg: '图片另存为...',
    ctxBack: '← 后退',
    ctxForward: '→ 前进',
    ctxReload: '↻ 刷新页面',
    ctxTranslatePage: '🌐 翻译此页面',
    ctxReaderMode: '📖 进入纯净阅读模式',
    ctxScreenshot: '📸 截屏当前页面',
    ctxInspect: '🛠️ 检查元素 (DevTools)',
    toastDownloadStart: '开始下载: {name}',
    toastDownloadDone: '下载完成: {name}',
    toastTranslateDisabled: '外部翻译服务默认已关闭，请前往「设置 → 网页翻译配置」手动开启',
    toastTranslateOpenPage: '请先打开一个网页再使用全文翻译',
    toastTranslated: '已翻译 {count} 处文本（再次点击恢复原文）',
    toastTranslateRestored: '已恢复网页原文',
    toastReaderOpenPage: '请在文章网页中使用阅读模式',
    toastReaderFailed: '阅读模式提取失败: {err}',
    toastShotSaved: '截图已保存: {name}',
    toastBmExported: '书签导出成功',
    toastBmImported: '成功导入 {count} 条书签',
    toastHistoryCleared: '历史记录已清除',
    toastShieldPaused: '已暂停对 {host} 的广告拦截',
    toastShieldResumed: '已恢复对 {host} 的广告拦截',
    toastVaultSaved: '已保存账号: {user}',
    toastVaultExported: '密码已导出',
    toastVaultImported: '已导入 {count} 条密码',
    toastExtLoaded: 'Chrome 扩展加载成功',
    toastExtPkgInstalled: 'Chrome 扩展包安装成功',
    toastExtNoPopup: '该扩展无弹出界面',
    toastSyncOk: '数据同步完成',
    toastSyncFail: '同步失败: {err}',
    toastSyncImported: '同步包导入并合并完成',
    toastPrivacyCleared: '已清除选定的浏览隐私数据',
    errPageTitle: '无法访问此页面',
    errPageHeading: 'JOVQO Browser 无法连接该页面',
    errPageUrl: '目标地址：',
    errPageReason: '错误原因：',
    errPageReload: '重新加载',
    errExtNoManifest: '所选目录缺少有效的 manifest.json 文件',
    errExtBadPkg: '无法解析扩展包，请提供有效的 .crx 或 .zip Chrome 扩展文件',
    errSyncRemoteDisabled: '云端网络同步默认已关闭，请在「设置 → 端到端加密同步」中手动开启',
    errTranslateDisabled: '外部翻译服务默认关闭，请在「设置 → 网页翻译配置」中手动开启'
  },
  en: {
    winTitle: 'JOVQO Browser',
    winTitleIncognito: 'JOVQO Browser — Private Window',
    internalTitles: {
      'jovqo://newtab': 'New Tab',
      'jovqo://settings': 'Settings',
      'jovqo://bookmarks': 'Bookmarks',
      'jovqo://history': 'History',
      'jovqo://downloads': 'Downloads',
      'jovqo://passwords': 'Password Manager',
      'jovqo://extensions': 'Extensions',
      'jovqo://sync': 'Encrypted Sync',
      'jovqo://reader': 'Reader Mode',
      'jovqo://about': 'About JOVQO Browser'
    },
    ctxOpenNewTab: 'Open Link in New Tab',
    ctxOpenSplit: 'Open Link in Split View',
    ctxCopyLink: 'Copy Link Address',
    ctxCopySel: 'Copy Selection',
    ctxSearchSel: 'Search with Default Engine for "{q}"',
    ctxTranslateSel: '🌐 Translate Selection',
    ctxCut: 'Cut',
    ctxCopy: 'Copy',
    ctxPaste: 'Paste',
    ctxSelectAll: 'Select All',
    ctxCopyImg: 'Copy Image Address',
    ctxSaveImg: 'Save Image As...',
    ctxBack: '← Back',
    ctxForward: '→ Forward',
    ctxReload: '↻ Reload',
    ctxTranslatePage: '🌐 Translate Page',
    ctxReaderMode: '📖 Enter Reader Mode',
    ctxScreenshot: '📸 Capture Screenshot',
    ctxInspect: '🛠️ Inspect Element (DevTools)',
    toastDownloadStart: 'Download started: {name}',
    toastDownloadDone: 'Download completed: {name}',
    toastTranslateDisabled: 'External translation is OFF by default. Enable it in Settings → Translation.',
    toastTranslateOpenPage: 'Open a web page before using full-page translation',
    toastTranslated: 'Translated {count} text segments (click again to restore)',
    toastTranslateRestored: 'Restored original page text',
    toastReaderOpenPage: 'Open an article page to use Reader Mode',
    toastReaderFailed: 'Reader Mode extraction failed: {err}',
    toastShotSaved: 'Screenshot saved: {name}',
    toastBmExported: 'Bookmarks exported successfully',
    toastBmImported: 'Imported {count} bookmarks',
    toastHistoryCleared: 'Browsing history cleared',
    toastShieldPaused: 'Shield paused for {host}',
    toastShieldResumed: 'Shield resumed for {host}',
    toastVaultSaved: 'Saved account: {user}',
    toastVaultExported: 'Passwords exported',
    toastVaultImported: 'Imported {count} passwords',
    toastExtLoaded: 'Extension loaded successfully',
    toastExtPkgInstalled: 'Extension package installed successfully',
    toastExtNoPopup: 'This extension has no popup UI',
    toastSyncOk: 'Data sync completed',
    toastSyncFail: 'Sync failed: {err}',
    toastSyncImported: 'Sync bundle imported and merged',
    toastPrivacyCleared: 'Selected browsing data cleared',
    errPageTitle: 'Page Unavailable',
    errPageHeading: 'JOVQO Browser cannot connect to this page',
    errPageUrl: 'Target URL: ',
    errPageReason: 'Error details: ',
    errPageReload: 'Reload',
    errExtNoManifest: 'Selected folder does not contain a valid manifest.json file',
    errExtBadPkg: 'Cannot parse extension package. Please select a valid .crx or .zip extension archive',
    errSyncRemoteDisabled: 'Cloud network sync is OFF by default. Enable it in Settings → Encrypted Sync.',
    errTranslateDisabled: 'External translation is OFF by default. Enable it in Settings → Translation.'
  }
};

function getLang(lang) {
  return lang === 'en' ? 'en' : 'zh-CN';
}

function tm(lang, key, vars = {}) {
  const l = getLang(lang);
  let str = DICT[l]?.[key] ?? DICT['zh-CN']?.[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v ?? ''));
  }
  return str;
}

function internalTitle(lang, url) {
  const l = getLang(lang);
  return DICT[l]?.internalTitles?.[url] || 'JOVQO';
}

module.exports = { tm, internalTitle, getLang };
