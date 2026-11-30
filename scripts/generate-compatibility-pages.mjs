import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--check') || args.length > 1) throw new Error('Usage: node scripts/generate-compatibility-pages.mjs [--check]');
const check = args.includes('--check');
const read = (path) => readFile(resolve(root, path), 'utf8');
const [catalogueText, packageText, css, javascript, matcher] = await Promise.all([
  read('src/webCompatibility/catalog.json'), read('package.json'), read('docs/compatibility.css'), read('docs/compatibility.js'), read('src/webCompatibility/matcher.mjs'),
]);
const catalogue = JSON.parse(catalogueText);
const { version } = JSON.parse(packageText);
const languages = ['en', 'zh-CN'];
const channels = ['test', 'released'];

if (catalogue.schemaVersion !== 1 || !channels.includes(catalogue.channel) || !Array.isArray(catalogue.rules)) {
  throw new Error('Invalid website compatibility catalogue');
}

const names = new Set();
const previewHosts = new Set([
  'code.claude.com', 'aistudio.google.com', 'docs.x.ai', 'docs.perplexity.ai', 'platform.kimi.com',
  'platform.minimax.cn', 'platform.qianwenai.com', 'docs.bigmodel.cn',
]);
for (const rule of catalogue.rules) {
  if (!/^[a-z0-9-]+$/.test(rule.id) || names.has(rule.id)) throw new Error(`Invalid or duplicate rule ID: ${rule.id}`);
  names.add(rule.id);
  if (!Array.isArray(rule.hosts) || !rule.hosts.length || rule.hosts.some((host) => !/^(?:\*\.)?[a-z0-9.-]+\.[a-z]+$/.test(host))) {
    throw new Error(`Invalid host rule: ${rule.id}`);
  }
  if (!rule.path.startsWith('^/')) {
    if (!rule.path.startsWith('^(?:/')) throw new Error(`Path pattern must start at the URL root: ${rule.id}`);
  }
  new RegExp(rule.path);
  if (!languages.every((locale) => rule.title?.[locale]?.trim() && rule.reason?.[locale]?.trim())
    || !['embed', 'preview', 'link'].includes(rule.mode)
    || !['verified', 'blocked', 'unverified'].includes(rule.status)
    || !/^\d{4}-\d{2}-\d{2}$/.test(rule.verifiedOn)
    || !rule.browsers?.length || rule.browsers.some((browser) => !['chrome', 'edge', 'safari'].includes(browser))) {
    throw new Error(`Incomplete rule: ${rule.id}`);
  }
  if (rule.mode === 'preview' && !['markdown', 'github'].includes(rule.preview?.kind)) {
    throw new Error(`Preview without an adapter: ${rule.id}`);
  }
  if (rule.preview?.kind === 'markdown') {
    const url = new URL(rule.preview.url);
    if (url.protocol !== 'https:' || !previewHosts.has(url.hostname) || url.port || url.username || url.password
      || url.search || url.hash || !url.pathname.endsWith('.md')) throw new Error(`Noncanonical Markdown URL: ${rule.id}`);
  }
}

const site = 'https://xixi-kitchen.github.io/bookmark-atlas';
const support = 'https://github.com/xixi-kitchen/bookmark-atlas/issues/new/choose';
const languageText = {
  en: {
    pageTitle: 'Website compatibility', skip: 'Skip to content', home: 'Home', guide: 'Guide', help: 'Help',
    intro: 'The canvas tries to load the webpage first. Find optional read-only previews and advice for pages that have trouble loading.',
    badge: { test: `Test build based on v${version}`, released: `Available in v${version}` },
    testNote: 'Verified means a sample was checked during development. The new compatibility rules are available in the test build.',
    releasedNote: 'Verified means a sample was checked with the named browser. Site access settings can change.',
    query: 'Search by site or paste a URL', placeholder: 'Example: github.com or a page URL',
    mode: 'Recommended option', browser: 'Browser', all: 'All', empty: 'No matching entry. You can still try embedding this HTTPS page on the canvas.',
    modeLabel: { embed: 'Webpage embed', preview: 'Read-only preview', link: 'Open original' },
    stateLabel: { verified: 'Sample verified', blocked: 'Embedding restricted', unverified: 'Not confirmed' },
    verified: 'Checked', request: 'Request another site', privacy: 'Privacy', language: '中文',
    requestNote: 'Include a public webpage and the browser and extension versions when reporting a result.',
  },
  'zh-CN': {
    pageTitle: '网站兼容性', skip: '跳到正文', home: '首页', guide: '指南', help: '帮助',
    intro: '画板会先尝试加载网页。这里可以查找加载遇到问题时的建议，以及哪些页面提供可选的只读预览。',
    badge: { test: `基于 v${version} 的测试版`, released: `适用于 v${version}` },
    testNote: '「样本已验证」指开发阶段验证过样例页面。新增兼容性规则目前供测试版验收。',
    releasedNote: '「样本已验证」指用于验证的样例在所列浏览器通过测试。网站访问设置可能变化。',
    query: '按网站查找或粘贴网址', placeholder: '例如 github.com 或具体网页网址',
    mode: '建议方式', browser: '浏览器', all: '全部', empty: '没有匹配条目。你仍可在画板上尝试嵌入此 HTTPS 网页。',
    modeLabel: { embed: '嵌入网页', preview: '只读预览', link: '打开原页' },
    stateLabel: { verified: '样本已验证', blocked: '嵌入受限', unverified: '尚未确认' },
    verified: '验证日期', request: '申请网站适配', privacy: '隐私政策', language: 'English',
    requestNote: '反馈时可提供公开网页、浏览器和扩展版本。',
  },
};
const browserLabels = { chrome: 'Chrome', edge: 'Edge', safari: 'Safari' };
const escapeHtml = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

function renderPage(language, bundled) {
  const t = languageText[language];
  const chinese = language === 'zh-CN';
  const other = chinese ? 'en' : 'zh-CN';
  const prefix = chinese ? '../' : '';
  const pagePath = (locale) => locale === 'zh-CN' ? '/zh/compatibility.html' : '/compatibility.html';
  const prefixSite = bundled ? `${site}/${chinese ? 'zh/' : ''}` : '';
  const pageAsset = bundled ? '../' : prefix;
  const icon = bundled ? '../../icons/icon-48.png' : `${prefix}store-assets/icon-128.png`;
  const otherLanguage = bundled ? `../${other}/index.html` : chinese ? '../compatibility.html' : 'zh/compatibility.html';
  const renderOption = ([id, label]) => `<option value="${id}">${escapeHtml(label)}</option>`;
  const rows = catalogue.rules.map((rule) => {
    return `      <article class="compatibility-entry" id="${rule.id}" data-mode="${rule.mode}" data-browsers="${rule.browsers.join(' ')}">
        <div class="compatibility-entry__body">
          <h2><a href="#${rule.id}">${escapeHtml(rule.title[language])}</a></h2>
          <p class="compatibility-reason">${escapeHtml(rule.reason[language])}</p>
          <p class="compatibility-hosts">${rule.hosts.map((host) => `<code>${escapeHtml(host)}</code>`).join(' ')}</p>
        </div>
        <dl class="compatibility-entry__meta">
          <div><dt>${t.mode}</dt><dd>${t.modeLabel[rule.mode]}</dd></div>
          <div><dt>${t.browser}</dt><dd>${rule.browsers.map((browser) => browserLabels[browser]).join(', ')}</dd></div>
          <div><dt>${t.verified}</dt><dd><time datetime="${rule.verifiedOn}">${rule.verifiedOn}</time></dd></div>
        </dl>
        <p class="compatibility-state" data-state="${rule.status}">${t.stateLabel[rule.status]}</p>
      </article>`;
  }).join('\n');
  return `<!doctype html>
<html lang="${language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(t.intro)}">
  <title>${t.pageTitle} · Bookmark Atlas</title>
  <link rel="canonical" href="${site}${pagePath(language)}">
  <link rel="alternate" hreflang="en" href="${site}${pagePath('en')}">
  <link rel="alternate" hreflang="zh-CN" href="${site}${pagePath('zh-CN')}">
  <link rel="stylesheet" href="${pageAsset}compatibility.css">
  <script type="module" src="${pageAsset}compatibility.js" defer></script>
</head>
<body>
  <a class="skip-link" href="#main">${t.skip}</a>
  <header class="compatibility-nav page-width">
    <a class="brand" href="${prefixSite}index.html"><img src="${icon}" alt="" width="36" height="36">Bookmark Atlas</a>
    <nav aria-label="${chinese ? '主导航' : 'Primary'}">
      <a href="${prefixSite}index.html">${t.home}</a><a href="${prefixSite}guide.html">${t.guide}</a><a href="${prefixSite}support.html">${t.help}</a>
      <a data-language-switch href="${otherLanguage}" lang="${other}" hreflang="${other}">${t.language}</a>
    </nav>
  </header>
  <main class="page-width" id="main">
    <section class="compatibility-intro">
      <h1>${t.pageTitle}</h1>
      <p>${t.intro}</p>
      <div class="compatibility-edition"><strong>${t.badge[catalogue.channel]}</strong><p>${catalogue.channel === 'test' ? t.testNote : t.releasedNote}</p></div>
    </section>
    <section class="compatibility-filters" aria-label="${chinese ? '筛选网站' : 'Filter websites'}" data-compatibility-filters hidden>
      <label>${t.query}<input type="search" id="compatibility-query" placeholder="${escapeHtml(t.placeholder)}" autocomplete="off" spellcheck="false"></label>
      <label>${t.mode}<select id="compatibility-mode"><option value="">${t.all}</option>${Object.entries(t.modeLabel).map(renderOption).join('')}</select></label>
      <label>${t.browser}<select id="compatibility-browser"><option value="">${t.all}</option>${Object.entries(browserLabels).map(renderOption).join('')}</select></label>
    </section>
    <section class="compatibility-catalogue" aria-label="${t.pageTitle}">
      <p class="compatibility-lookup" role="status" hidden></p>
      <p class="compatibility-empty" role="status" hidden>${t.empty}</p>
${rows}
    </section>
  </main>
  <footer class="compatibility-footer page-width">
    <div><a href="${support}" target="_blank" rel="noopener noreferrer">${t.request}</a><p>${t.requestNote}</p></div>
    <a href="${prefixSite}privacy.html">${t.privacy}</a>
  </footer>
</body>
</html>
`;
}

const catalogueModule = `// Generated from src/webCompatibility/catalog.json.\nexport default ${JSON.stringify(catalogue.rules)};\n`;
const outputs = [
  ['docs/compatibility-catalogue.js', catalogueModule],
  ['docs/compatibility-matcher.js', matcher],
  ['docs/compatibility.html', renderPage('en', false)],
  ['docs/zh/compatibility.html', renderPage('zh-CN', false)],
  ['public/site-compatibility/en/index.html', renderPage('en', true)],
  ['public/site-compatibility/zh-CN/index.html', renderPage('zh-CN', true)],
  ['public/site-compatibility/compatibility.css', css],
  ['public/site-compatibility/compatibility-catalogue.js', catalogueModule],
  ['public/site-compatibility/compatibility-matcher.js', matcher],
  ['public/site-compatibility/compatibility.js', javascript],
];
const pending = [];
for (const [path, expected] of outputs) {
  let current;
  try { current = await read(path); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (current !== expected) pending.push([path, expected]);
}
if (check && pending.length) throw new Error(`Stale compatibility page: ${pending[0][0]}. Run npm run compatibility:generate.`);
for (const [path, expected] of pending) {
  await mkdir(dirname(resolve(root, path)), { recursive: true });
  await writeFile(resolve(root, path), expected, 'utf8');
}
console.log(check ? 'Website compatibility pages are current.' : 'Website and extension compatibility pages generated.');
