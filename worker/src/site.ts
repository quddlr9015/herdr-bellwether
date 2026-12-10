/** The website: the home page, the people's ranking, the models ranking and the downloads, each in every language. */
import type { Env } from "./env";
import { utcDay } from "./dates";
import { type Board, leaderboard } from "./leaderboard";
import { makerLogo } from "./logos";
import { type ModelBoard, MODEL_METRICS, MODEL_PERIODS, type ModelMetric, type ModelPeriod, modelBoard } from "./models";
import { DOCS_URL, type DownloadTarget, LOGO_URL, PAGE_HEADERS, RELEASES_URL, htmlText, latestRelease } from "./pages";
import { FAMILIES } from "./pricing";
import { NEW_DAYS, SKILL_CATEGORIES, SKILL_PERIODS, type Skill, skillBoard } from "./skills";
import { DEFAULT_LOCALE, LANGUAGE_COOKIE, LANGUAGE_NAMES, SITE_LOCALES, SITE_ORIGIN, SOCIAL_LOCALES, type SiteLocale, type SitePage, sitePath, siteText } from "./site-locales";

const SITE_STYLE = `
*{box-sizing:border-box}
:root{--page:#0E0F15;--panel:#1B1D26;--panel-2:#242733;--line:#2B2E3B;--text:#ECEDF3;--text-2:#A8ABBA;--muted:#737788;--accent:#7B61FF;--accent-2:#B9A9FF;--win:#5383E8;--gold:#EFB94B}
body{margin:0;font:17px/1.6 "Pretendard Variable","Apple SD Gothic Neo",system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--text);overflow-wrap:anywhere;
  background:radial-gradient(70% 45% at 85% 0%,rgb(123 97 255/.30),transparent 62%),radial-gradient(60% 40% at 0% 38%,rgb(83 131 232/.14),transparent 62%),var(--page)}
html:lang(ko) body{word-break:keep-all}
a{color:inherit}
.num{font-family:"Barlow Condensed","Pretendard Variable",sans-serif;font-weight:800;font-variant-numeric:tabular-nums}
.wrap{max-width:1120px;margin:0 auto;padding:0 28px}
header{display:flex;align-items:center;gap:12px;padding:22px 0;font-weight:800;font-size:18px}
header img{width:34px;height:34px;border-radius:9px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;line-height:1.2}
.language-picker{position:relative;margin-inline-start:auto;font-size:14px;font-weight:650;white-space:nowrap}
header nav + .language-picker{margin-inline-start:8px}
.language-picker summary{display:flex;align-items:center;gap:7px;min-height:40px;cursor:pointer;border:1px solid #64687d;border-radius:8px;padding:6px 10px;list-style:none}
.language-picker summary::-webkit-details-marker{display:none}
.language-picker summary::after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1px 1px 0;transform:rotate(45deg);margin-inline-start:2px}
.language-picker[open] summary::after{transform:rotate(225deg)}
.language-menu{position:absolute;z-index:2;inset-inline-end:0;top:calc(100% + 6px);min-width:126px;padding:4px;background:var(--panel);border:1px solid #64687d;border-radius:8px}
.language-menu a{display:block;padding:6px 10px;text-decoration:none;border-radius:4px}
.language-menu a:hover,.language-menu a[aria-current]{background:var(--panel-2);color:var(--accent-2)}
a:focus-visible,summary:focus-visible{outline:2px solid var(--accent-2);outline-offset:3px}
header nav{margin-left:auto;display:flex;gap:24px;font-weight:600;font-size:15px}
header nav a{text-decoration:none;color:var(--text-2)}
header nav a:hover{color:var(--text)}
.hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:56px;align-items:center;padding:56px 0 72px}
.eyebrow{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:rgb(123 97 255/.14);color:var(--accent-2);font-weight:700;font-size:14px;letter-spacing:.02em}
h1{font-size:68px;line-height:1.08;letter-spacing:-.035em;font-weight:900;margin:22px 0 20px}
h1 em,h2 em{font-style:normal;background:linear-gradient(90deg,#B9A9FF,#7FA6FF);-webkit-background-clip:text;background-clip:text;color:transparent}
.lead{font-size:20px;color:var(--text-2);max-width:540px;margin:0 0 34px}
.primary{display:inline-flex;align-items:center;gap:10px;background:var(--accent);color:#fff;text-decoration:none;font-weight:800;font-size:18px;padding:16px 28px;border-radius:14px;box-shadow:0 10px 30px rgb(123 97 255/.4)}
.primary:hover{background:#6A4FF4}
.meta{margin-top:16px;font-size:14px;color:var(--muted)}
.meta a{color:var(--accent-2)}
.device{justify-self:center;width:min(400px,100%);border-radius:28px;overflow:hidden;box-shadow:0 0 0 1px rgb(255 255 255/.08),0 40px 90px -20px rgb(0 0 0/.8),0 0 140px -30px rgb(123 97 255/.55)}
.device img{display:block;width:100%;height:auto}
section{padding:80px 0;border-top:1px solid var(--line)}
h2{font-size:44px;line-height:1.15;letter-spacing:-.03em;font-weight:900;margin:0 0 14px}
.sub{font-size:19px;color:var(--text-2);margin:0 0 40px;max-width:640px}
.ladder{display:grid;grid-template-columns:repeat(10,1fr);gap:8px;align-items:end}
.tier{text-align:center}
.tier img{width:100%;height:auto;max-width:104px;aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 12px 18px rgb(0 0 0/.5))}
.tier b{display:block;margin-top:6px;font-size:14px;font-weight:800}
.tier span{display:block;font-size:17px;color:var(--muted)}
.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;align-items:center}
.split .device{width:min(360px,100%)}
.points{list-style:none;padding:0;margin:0;display:grid;gap:22px}
.points li{padding-left:20px;border-left:3px solid var(--accent)}
.points b{display:block;font-size:19px;font-weight:800;margin-bottom:4px}
.points span{color:var(--text-2);font-size:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.dl{display:block;text-decoration:none;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px}
.dl:hover{border-color:var(--accent)}
.dl b{display:block;font-size:16px;font-weight:800}
.dl span{font-size:14px;color:var(--muted)}
.note{font-size:14px;color:var(--muted);margin-top:16px;max-width:760px}
.note a{color:var(--accent-2)}
footer{padding:28px 0 48px;font-size:14px;color:var(--muted);display:flex;gap:18px;flex-wrap:wrap;border-top:1px solid var(--line)}
.hero>div,.split>div{min-width:0}
@media (max-width:900px){.hero,.split{grid-template-columns:minmax(0,1fr)}h1{font-size:48px}h2{font-size:34px}.ladder{grid-template-columns:repeat(5,minmax(0,1fr));row-gap:22px}.split .device{order:-1}}
@media (max-width:600px){.wrap{padding:0 20px}header nav{display:none}header nav + .language-picker{margin-inline-start:auto}.hero .device{display:none}.hero{padding:28px 0 56px;gap:40px}h1{font-size:40px}.lead{font-size:18px}section{padding:56px 0}h2{font-size:30px}.sub{font-size:17px}.grid{grid-template-columns:1fr}.tier b{font-size:12px}.tier span{font-size:15px}}
@media (max-width:420px){.ladder{grid-template-columns:repeat(4,minmax(0,1fr))}}
nav a[aria-current]{color:var(--text);box-shadow:0 2px 0 var(--accent)}
.logo{display:inline-grid;place-items:center;flex:none;vertical-align:-3px}.logo svg{width:100%;height:100%}
.quiet{color:var(--text-2);font-size:15px;margin:8px 0 0}
.primary.small{font-size:15px;padding:10px 18px;border-radius:11px;margin-top:14px}
.teasers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;padding:8px 0 72px}
.teaser{display:flex;flex-direction:column;text-decoration:none;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:20px 22px}
.teaser:hover{border-color:var(--accent)}.teaser>small{color:var(--text-2);font-size:13px;font-weight:700;margin-bottom:12px}
.teaser .big{display:flex;align-items:center;gap:10px;font-size:19px;font-weight:800;overflow-wrap:anywhere}
.teaser .huge{font-size:42px;line-height:1.1;margin-top:8px}.teaser .unit{font:700 14px "Pretendard Variable",sans-serif;color:var(--text-2);margin-left:6px}
.teaser .go{margin-top:auto;padding-top:14px;color:var(--accent-2);font-weight:700;font-size:14px}
.trio{display:flex;gap:6px}.trio span{flex:1;min-width:0;padding:8px 10px;border-radius:10px;background:var(--panel-2);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.trio small{display:block;color:var(--muted);font-size:12px}.trio b{display:block;font-size:22px}
.page-head{padding:36px 0 22px}.page-head h1,.head h1{font-size:50px;margin:14px 0 10px}.head h1 em{font-style:normal}
.head{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:48px;align-items:end;padding:36px 0 24px}
.head .sub,.page-head .sub{margin:0}
.share{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px 20px}.share h2{margin:0 0 12px;font-size:13px;color:var(--text-2);font-weight:700;letter-spacing:0}
.share-bar{display:flex;height:12px;border-radius:6px;overflow:hidden;gap:2px}.share-bar i{display:block}
.share ul{list-style:none;padding:0;margin:14px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;font-size:14px}.share li{display:flex;align-items:center;gap:8px}.share li b{margin-left:auto;font-size:17px}
.controls{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;padding:16px 0 22px;border-top:1px solid var(--line)}
.seg{display:inline-flex;padding:3px;border-radius:10px;background:var(--panel);border:1px solid var(--line)}
.seg a{text-decoration:none;color:var(--text-2);font-size:14px;font-weight:700;padding:6px 14px;border-radius:7px}.seg a[aria-current]{background:var(--panel-2);color:var(--text);box-shadow:0 0 0 1px #3a3e4f}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}.chips a{display:inline-flex;align-items:center;gap:6px;text-decoration:none;padding:6px 11px;border:1px solid var(--line);border-radius:999px;font-size:13px;font-weight:700;color:var(--text-2)}
.chips a[aria-current]{border-color:var(--accent);color:var(--text);background:rgb(123 97 255/.12)}
.podium{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.pod{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:20px 22px 18px;overflow:hidden}.pod::before{content:"";position:absolute;inset:0 0 auto;height:3px;background:var(--medal)}
.pod.p1{--medal:var(--gold);background:linear-gradient(180deg,rgb(239 185 75/.10),transparent 55%),var(--panel);border-color:rgb(239 185 75/.45)}.pod.p2{--medal:#C9D1DC}.pod.p3{--medal:#D9935F}
.pod-top{display:flex;align-items:center;justify-content:space-between}.pod-rank{font-size:44px;line-height:1;color:var(--medal)}
.pod-name{display:flex;align-items:center;gap:10px;margin:14px 0 10px}.pod-name b{display:block;font-size:19px;overflow-wrap:anywhere}.pod-name small{color:var(--muted);font-size:13px}
.pod-tokens{font-size:50px;line-height:1}.pod-tokens small{font:700 14px "Pretendard Variable",sans-serif;color:var(--text-2);margin-left:6px}
.pod-share{height:6px;border-radius:3px;background:var(--panel-2);margin:14px 0;overflow:hidden}.pod-share i{display:block;height:100%;background:var(--medal)}
.pod dl{display:grid;grid-template-columns:repeat(3,1fr);margin:0;gap:8px}.pod dt{font-size:12px;color:var(--muted)}.pod dd{margin:0;font-size:20px}
.chg{font-family:"Barlow Condensed",sans-serif;font-weight:800;font-size:14px;padding:1px 7px;border-radius:6px;justify-self:start}
.chg.up{color:#4FD18B;background:rgb(79 209 139/.12)}.chg.down{color:#F2667A;background:rgb(242 102 122/.12)}.chg.same{color:var(--muted)}.chg.new{color:#1b1b1e;background:var(--accent-2);font-size:12px}
.table{margin:22px 0 0;padding:0;list-style:none;background:var(--panel);border:1px solid var(--line);border-radius:18px;overflow:hidden}
.thead,.row{display:grid;align-items:center;gap:12px;padding:0 22px}.models .thead,.models .row{grid-template-columns:44px 52px minmax(0,1.4fr) minmax(0,1fr) 84px 66px 96px}
.people .thead,.people .row{grid-template-columns:44px 52px minmax(0,1.6fr) minmax(0,1fr) 90px 96px}
.thead{height:42px;font-size:12px;color:var(--muted);font-weight:700;border-bottom:1px solid var(--line)}.thead span:nth-child(n+5){text-align:right}
.row{min-height:58px}.row+.row,.table li+li{border-top:1px solid var(--line)}.row:hover{background:var(--panel-2)}.row.other{min-height:46px}
.rk{font-size:22px;color:var(--text-2)}
.mdl,.who{display:flex;align-items:center;gap:10px;min-width:0}.mdl b,.who b{font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mdl small{color:var(--muted);font-size:12.5px;white-space:nowrap}
.who small{display:flex;align-items:center;gap:5px;color:var(--muted);font-size:12.5px}.face{border-radius:10px;object-fit:cover;background:var(--panel-2);flex:none}
.bar{height:8px;border-radius:4px;background:var(--panel-2);overflow:hidden}.bar i{display:block;height:100%;border-radius:4px;background:var(--accent)}
.row .t{text-align:right;font-size:21px}.row .u,.row .c{text-align:right;font-size:17px;color:var(--text-2)}
.more{display:block;text-align:center;padding:14px;color:var(--accent-2);font-weight:700;font-size:14px}
.lower{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;margin-top:14px}.box{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:20px 22px}
.box h2{font-size:18px;margin:0 0 4px;letter-spacing:-.01em}.cta{background:linear-gradient(135deg,rgb(123 97 255/.22),rgb(83 131 232/.10)),var(--panel);border-color:rgb(123 97 255/.45)}
.empty{padding:48px 0;text-align:center;color:var(--text-2)}.fine{color:var(--muted);font-size:13px;margin:22px 0 0;max-width:760px}
.dlgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}.dl.main{grid-column:span 2;background:linear-gradient(135deg,rgb(123 97 255/.25),rgb(83 131 232/.1)),var(--panel);border-color:rgb(123 97 255/.5)}.dl.main b{font-size:22px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:22px 0 8px}.steps div{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px;font-size:14.5px;color:var(--text-2)}.steps b{display:block;color:var(--text);font-size:16px;margin-bottom:4px}
main{padding-bottom:48px}
body{min-height:100vh;background-repeat:no-repeat;background-color:var(--page)}
@media (max-width:900px){.head{grid-template-columns:minmax(0,1fr)}.teasers{grid-template-columns:minmax(0,1fr)}.podium{grid-template-columns:minmax(0,1fr)}.lower{grid-template-columns:minmax(0,1fr)}}
@media (max-width:760px){.page-head h1,.head h1{font-size:34px}.chips{margin-left:0}.steps{grid-template-columns:1fr}.dl.main{grid-column:auto}
 .thead{display:none}.models .row,.people .row{grid-template-columns:30px minmax(0,1fr) auto;grid-template-areas:"rk name t" "chg bar u";row-gap:6px;padding:12px 16px}
 .row .rk{grid-area:rk}.row .chg{grid-area:chg}.row .mdl,.row .who{grid-area:name}.row .bar{grid-area:bar}.row .t{grid-area:t}.row .u{grid-area:u}.people .row .c{grid-area:u}.models .row .c,.mdl small{display:none}}
`;

/** Remembers an explicit language choice; on the home page points the main button at this computer's installer, and on the download page brings that installer forward. */
const SITE_SCRIPT = `
for (const link of document.querySelectorAll('[data-site-language]')) {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    document.cookie = '${LANGUAGE_COOKIE}=' + link.dataset.siteLanguage + '; Max-Age=31536000; Path=/; SameSite=Lax' +
      (location.protocol === 'https:' ? '; Secure' : '');
  });
}

(async () => {
  const button = document.getElementById('primary');
  // Links from before the pages were split (the app's Download button among them) open the download page.
  if (button && location.hash === '#downloads') return location.replace(button.dataset.download);
  const ua = navigator.userAgent;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(ua) && navigator.maxTouchPoints > 1);
  if (isMobile) return;
  let target = null, label = null;
  const architecture = async () => {
    const data = navigator.userAgentData;
    if (!data || typeof data.getHighEntropyValues !== 'function') return null;
    try { return (await data.getHighEntropyValues(['architecture'])).architecture; } catch { return null; }
  };
  if (/Windows/i.test(ua)) {
    target = (await architecture()) === 'arm' ? 'win-arm64' : 'win-x64';
    label = 'windows';
  } else if (/Linux/i.test(ua)) {
    target = 'linux-x64';
    label = 'linux';
  } else if (/Mac/i.test(ua)) {
    // Keep both Mac installers open when the browser hides the CPU; Apple silicon is the likelier.
    target = (await architecture()) === 'x86' ? 'mac-x64' : 'mac-arm64';
    label = 'mac';
  }
  if (!target) return;
  if (button) {
    button.href = '/download/' + target;
    button.textContent = button.dataset[label];
  }
  const card = document.getElementById('download-' + target);
  if (card) card.classList.add('main'), card.parentNode.prepend(card);
})();
`;

// ---- Shared pieces ----

type Copy = Parameters<typeof siteText>[1];
type Text = (key: Copy, values?: Record<string, string | number>) => string;

/** The page's words in its language, escaped, with {name} filled in. */
const textIn = (locale: SiteLocale): Text => (key, values = {}) =>
  htmlText(Object.entries(values).reduce((text, [name, value]) => text.replace("{" + name + "}", String(value)), siteText(locale, key)));

/** Tokens as the app writes them: 1.2B, 340M, 12K. */
export function tokensText(tokens: number): string {
  const short = (value: number, unit: string) => (value >= 100 ? Math.round(value) : Math.round(value * 10) / 10) + unit;
  if (tokens >= 1e9) return short(tokens / 1e9, "B");
  if (tokens >= 1e6) return short(tokens / 1e6, "M");
  if (tokens >= 1e3) return short(tokens / 1e3, "K");
  return String(tokens);
}

const moneyText = (usd: number) => "$" + Math.round(usd).toLocaleString("en-US");
/** A share in percent: whole numbers, one decimal under 1%, and "<0.1%" for a sliver. */
const shareText = (percent: number) => (percent < 0.1 ? "<0.1%" : percent < 1 ? percent.toFixed(1) + "%" : Math.round(percent) + "%");

/** The makers' names as people know the companies. */
const MAKER_NAMES: Record<string, string> = {
  claude: "Anthropic", gpt: "OpenAI", gemini: "Google", grok: "xAI", deepseek: "DeepSeek", qwen: "Alibaba",
  kimi: "Moonshot", glm: "Zhipu", mistral: "Mistral", llama: "Meta",
};
const MAKER_COLORS: Record<string, string> = {
  claude: "#E8825B", gpt: "#5B8DEF", gemini: "#A88BFA", grok: "#C9CCD6", deepseek: "#4D6BFE", qwen: "#7C6CF2",
  kimi: "#8EA2C8", glm: "#5BC0BE", mistral: "#F2A33A", llama: "#4FA3F7", other: "#737788",
};
const makerName = (t: Text, family: string) => MAKER_NAMES[family] ?? t("others");
const makerColor = (family: string) => MAKER_COLORS[family] ?? MAKER_COLORS.other!;

/** Places moved against the board before: up, down, unchanged, or new on it. */
function moveBadge(rank: number, previous: number | null) {
  if (previous === null) return '<span class="chg new">NEW</span>';
  if (previous > rank) return '<span class="chg up">▲' + (previous - rank) + "</span>";
  if (previous < rank) return '<span class="chg down">▼' + (rank - previous) + "</span>";
  return '<span class="chg same">–</span>';
}

/** One choice of a page's filters, as a link to the page with it chosen. */
const choice = (href: string, label: string, chosen: boolean) =>
  '<a href="' + htmlText(href) + '"' + (chosen ? ' aria-current="true"' : "") + ">" + label + "</a>";

/** A query string for a page from its filters, leaving out the ones at their first (default) value. */
function queryOf(values: Record<string, string>, defaults: Record<string, string>) {
  const params = new URLSearchParams(Object.entries(values).filter(([name, value]) => value !== defaults[name]));
  const query = params.toString();
  return query ? "?" + query : "";
}

/** A filter from the query: the value asked for when it is one of the allowed ones, or else the first. */
function pick<T extends string>(url: URL, name: string, allowed: readonly T[]): T {
  const asked = url.searchParams.get(name);
  return allowed.find((value) => value === asked) ?? allowed[0]!;
}

interface Shell {
  locale: SiteLocale;
  page: SitePage;
  title: string;
  description: string;
  body: string;
  negotiated?: boolean;
  structuredData?: string;
}

/** A website page: the head, the header with its menu and language picker, the body and the footer. */
function sitePage({ locale, page, title, description, body, negotiated = false, structuredData }: Shell): Response {
  const t = textIn(locale);
  const canonical = SITE_ORIGIN + sitePath(locale, page);
  const image = DOCS_URL + "/site-usage-" + locale.toLowerCase() + ".jpg";
  const alternatives = SITE_LOCALES.map((other) => '<link rel="alternate" hreflang="' + other + '" href="' + SITE_ORIGIN + sitePath(other, page) + '">').join("\n");
  const socialAlternatives = SITE_LOCALES.filter((other) => other !== locale)
    .map((other) => '<meta property="og:locale:alternate" content="' + SOCIAL_LOCALES[other] + '">').join("\n");
  const languageLinks = SITE_LOCALES.map((other) => '<a href="' + sitePath(other, page) + '" lang="' + other + '" hreflang="' + other + '" data-site-language="' + other + '"' +
    (other === locale ? ' aria-current="page"' : "") + ">" + LANGUAGE_NAMES[other] + "</a>").join("");
  const nav = ([["home", "navHome"], ["rank", "navRank"], ["models", "navModels"], ["skills", "navSkills"], ["download", "downloads"]] as const)
    .map(([target, label]) => '<a href="' + sitePath(locale, target) + '"' + (target === page ? ' aria-current="page"' : "") + ">" + t(label) + "</a>").join("");
  const html = '<!doctype html><html lang="' + locale + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    "<title>" + title + "</title>\n" +
    '<meta name="description" content="' + description + '">\n' +
    '<meta name="google-site-verification" content="9kuoI-UR_qHJFxgs3z060Q7wNyVr6sLLbtJ1JnXkGLs">\n' +
    '<link rel="canonical" href="' + canonical + '">\n' + alternatives + "\n" +
    '<link rel="alternate" hreflang="x-default" href="' + SITE_ORIGIN + sitePath(DEFAULT_LOCALE, page) + '">\n' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="League of Tokens">\n' +
    '<meta property="og:url" content="' + canonical + '"><meta property="og:locale" content="' + SOCIAL_LOCALES[locale] + '">\n' + socialAlternatives + "\n" +
    '<meta property="og:title" content="' + title + '"><meta property="og:description" content="' + description + '">\n' +
    '<meta property="og:image" content="' + image + '"><meta name="twitter:card" content="summary">\n' +
    '<meta name="twitter:title" content="' + title + '"><meta name="twitter:description" content="' + description + '"><meta name="twitter:image" content="' + image + '">\n' +
    (structuredData ? '<script type="application/ld+json">' + structuredData + "</script>\n" : "") +
    '<link rel="icon" href="' + LOGO_URL + '">\n' +
    '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css">\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&display=swap" rel="stylesheet">\n' +
    "<style>" + SITE_STYLE + "</style></head><body>\n" +
    '<div class="wrap">\n<header><a class="brand" href="' + sitePath(locale, "home") + '"><img src="' + LOGO_URL + '" alt="" width="34" height="34">League of Tokens</a>\n' +
    '<nav aria-label="' + t("nav") + '">' + nav + "</nav>\n" +
    '<details class="language-picker"><summary aria-label="' + t("language") + " · " + LANGUAGE_NAMES[locale] + '"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c4 4 4 14 0 18-4-4-4-14 0-18Z"/></svg><span lang="' + locale + '">' + LANGUAGE_NAMES[locale] + '</span></summary><div class="language-menu">' + languageLinks + "</div></details>\n" +
    "</header>\n<main>" + body + "</main>\n" +
    '<footer><span>© 2026 Kohana</span><a href="/privacy">' + t("privacy") + '</a><a href="mailto:kohana.manage@gmail.com">kohana.manage@gmail.com</a><a href="' + RELEASES_URL + '">' + t("release") + "</a></footer>\n" +
    "</div><script>" + SITE_SCRIPT + "</script></body></html>";
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-language": locale,
      "cache-control": negotiated ? "private, no-store" : "public, max-age=300",
      ...PAGE_HEADERS,
      ...(negotiated ? { vary: "Accept-Language, Cookie" } : {}),
    },
  });
}

// ---- Home ----

/** The app, the download, and a look at each board: this month's top model, top three people and the model rising fastest. */
export async function homePage(env: Env, locale: SiteLocale, negotiated = false): Promise<Response> {
  const t = textIn(locale);
  const today = utcDay(Date.now());
  const [release, models, people] = await Promise.all([
    latestRelease().catch(() => null),
    modelBoard(env, "month", "tokens", today),
    leaderboard(env, SITE_ORIGIN, "month", "tokens", today),
  ]);
  const version = release ? t("version") + " " + htmlText(release.version) + " · " : "";
  const gathering = '<p class="quiet">' + t("gathering") + "</p>";

  const top = models.models[0];
  const modelTeaser = '<a class="teaser" href="' + sitePath(locale, "models") + '"><small>' + t("teaserModel") + "</small>" +
    (top ? '<span class="big">' + makerLogo(top.family, 22) + htmlText(top.model) + '</span><div class="num huge">' + Math.round((top.tokens / Math.max(1, models.total_tokens)) * 100) + '%<span class="unit">' + t("teaserShare") + "</span></div>" : gathering) +
    '<span class="go">' + t("seeModels") + "</span></a>";
  const trio = people.entries.slice(0, 3).map((entry) => "<span><small>" + t("place", { n: entry.rank }) + '</small><b class="num">' + tokensText(entry.tokens) + "</b>" + htmlText(entry.login) + "</span>").join("");
  const peopleTeaser = '<a class="teaser" href="' + sitePath(locale, "rank") + '"><small>' + t("teaserPeople") + "</small>" +
    (trio ? '<div class="trio">' + trio + "</div>" : gathering) + '<span class="go">' + t("seeRank") + "</span></a>";
  // The model that climbed most in a week; failing that, one new on the board this week.
  const climbs = models.models.filter((model) => model.previous_rank !== null && model.previous_rank > model.rank)
    .sort((a, b) => (b.previous_rank! - b.rank) - (a.previous_rank! - a.rank));
  const newcomer = models.compared ? models.models.find((model) => model.previous_rank === null) : undefined;
  const riser = climbs[0] ?? newcomer;
  const riserTeaser = '<a class="teaser" href="' + sitePath(locale, "models") + '"><small>' + t("teaserRiser") + "</small>" +
    (riser ? '<span class="big">' + makerLogo(riser.family, 22) + htmlText(riser.model) + " " + moveBadge(riser.rank, riser.previous_rank) + '</span><p class="quiet">' +
      (riser.previous_rank === null ? t("riserNew", { users: riser.users }) : t("riserUp", { n: riser.previous_rank - riser.rank, users: riser.users })) + "</p>" : gathering) +
    '<span class="go">' + t("seeMore") + "</span></a>";

  const canonical = SITE_ORIGIN + sitePath(locale, "home");
  const image = DOCS_URL + "/site-usage-" + locale.toLowerCase() + ".jpg";
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": SITE_ORIGIN + "/#website", url: SITE_ORIGIN + "/", name: "League of Tokens", inLanguage: SITE_LOCALES },
      {
        "@type": "SoftwareApplication", "@id": SITE_ORIGIN + "/#app", name: "League of Tokens", url: canonical,
        inLanguage: locale, description: siteText(locale, "description"), operatingSystem: ["macOS", "Windows", "Linux"],
        applicationCategory: "UtilitiesApplication", screenshot: image, downloadUrl: SITE_ORIGIN + sitePath(locale, "download"),
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        ...(release ? { softwareVersion: release.version } : {}),
      },
    ],
  }).replace(/</g, "\\u003c");
  const download = sitePath(locale, "download");
  return sitePage({
    locale, page: "home", negotiated, structuredData, title: t("title"), description: t("description"),
    body: '<div class="hero"><div>' +
      '<span class="eyebrow">' + t("supported") + "</span>" +
      "<h1>" + t("heading") + " <em>" + t("emphasis") + "</em></h1>" +
      '<p class="lead">' + t("lead") + "</p>" +
      '<a id="primary" class="primary" href="' + download + '" data-download="' + download + '" data-mac="' + t("mac") + '" data-windows="' + t("windows") + '" data-linux="' + t("linux") + '">' + t("other") + "</a>" +
      '<div class="meta">' + version + t("free") + ' · <a href="' + download + '">' + t("other") + "</a></div>" +
      '</div><div class="device"><img src="' + image + '" alt="' + t("heroAlt") + '" width="800" height="1640" fetchpriority="high"></div></div>' +
      '<div class="teasers">' + modelTeaser + peopleTeaser + riserTeaser + "</div>",
  });
}

// ---- People ----

const RANK_PERIODS = ["month", "week", "day", "last-month"] as const;
const RANK_METRICS = ["tokens", "cost"] as const;
const RANK_BOARDS = ["all", "claude", "gpt", "gemini"] as const;
const SHORT_BOARD = 10;

/** Each listed person's most used maker in a period, by login. */
async function mainMakers(env: Env, logins: string[], periodKey: string) {
  if (logins.length === 0) return new Map<string, string>();
  const reply = await env.DB.prepare(
    "SELECT u.login, substr(t.period, 1, instr(t.period, ':') - 1) AS family, t.tokens FROM period_totals t JOIN users u ON u.id = t.user_id " +
    "WHERE t.period IN (SELECT value FROM json_each(?1)) AND u.login IN (SELECT value FROM json_each(?2))",
  ).bind(JSON.stringify(FAMILIES.map((family) => family + ":" + periodKey)), JSON.stringify(logins)).all<{ login: string; family: string; tokens: number }>();
  const best = new Map<string, { family: string; tokens: number }>();
  for (const row of reply.results) {
    if ((best.get(row.login)?.tokens ?? -1) < row.tokens) best.set(row.login, row);
  }
  return new Map([...best].map(([login, row]) => [login, row.family]));
}

/** The public board of people: this month, week or day, or last month; by tokens or cost; over every model or one maker's. */
export async function rankPage(env: Env, locale: SiteLocale, url: URL): Promise<Response> {
  const t = textIn(locale);
  const period = pick(url, "period", RANK_PERIODS);
  const metric = pick(url, "metric", RANK_METRICS);
  const board = pick(url, "family", RANK_BOARDS);
  const all = url.searchParams.get("all") === "1";
  const now = Date.now();
  const today = utcDay(now);
  // Last month is the month board of its last day.
  const firstOfMonth = new Date(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), 1)).getTime();
  const day = period === "last-month" ? utcDay(firstOfMonth - 1) : today;
  const kind = period === "last-month" ? "month" : period;
  const result = await leaderboard(env, SITE_ORIGIN, kind, metric, day, board as Board);
  const shown = all ? result.entries : result.entries.slice(0, SHORT_BOARD);
  const makers = await mainMakers(env, shown.map((entry) => entry.login), result.period.key);
  const values = { period, metric, family: board };
  const defaults = { period: "month", metric: "tokens", family: "all" };
  const link = (change: Partial<typeof values>, extra = "") => sitePath(locale, "rank") + queryOf({ ...values, ...change }, defaults) + extra;
  const periodLabels = { month: t("periodMonth"), week: t("periodWeek"), day: t("periodDay"), "last-month": t("periodLastMonth") };
  const controls = '<div class="controls"><div class="seg">' + RANK_PERIODS.map((value) => choice(link({ period: value }), periodLabels[value], value === period)).join("") + "</div>" +
    '<div class="seg">' + choice(link({ metric: "tokens" }), t("metricTokens"), metric === "tokens") + choice(link({ metric: "cost" }), t("metricCost"), metric === "cost") + "</div>" +
    '<div class="chips">' + RANK_BOARDS.map((value) => choice(link({ family: value }), value === "all" ? t("allAi") : makerLogo(value, 14) + makerName(t, value), value === board)).join("") + "</div></div>";
  const leader = Math.max(1, ...shown.map((entry) => (metric === "cost" ? entry.cost_usd : entry.tokens)));
  const rows = shown.map((entry) => {
    const family = makers.get(entry.login);
    const value = metric === "cost" ? entry.cost_usd : entry.tokens;
    return '<li class="row"><span class="rk num">' + entry.rank + "</span>" + moveBadge(entry.rank, entry.previous_rank) +
      '<span class="who"><img class="face" src="' + htmlText(entry.avatar_url ?? "") + '" alt="" width="32" height="32" loading="lazy"><span><b>' + htmlText(entry.login) + "</b>" +
      // The handle tells apart people who show the same name.
      "<small>" + (entry.handle ? "@" + htmlText(entry.handle) + (family ? " · " : "") : "") + (family ? makerLogo(family, 12) + t("mostly", { maker: makerName(t, family) }) : "") + "</small></span></span>" +
      '<span class="bar"><i style="width:' + (value / leader) * 100 + '%"></i></span>' +
      '<span class="num t">' + tokensText(entry.tokens) + '</span><span class="num c">' + moneyText(entry.cost_usd) + "</span></li>";
  }).join("");
  const more = result.participants > SHORT_BOARD
    ? '<li><a class="more" href="' + htmlText(all ? link({}) : link({}, (link({}).includes("?") ? "&" : "?") + "all=1")) + '">' + (all ? t("showTop") : t("showAll", { n: Math.min(result.participants, result.entries.length) })) + "</a></li>"
    : "";
  return sitePage({
    locale, page: "rank", title: t("rankPageTitle"), description: t("rankPageDescription"),
    body: '<div class="page-head"><span class="eyebrow">' + periodLabels[period] + " · " + htmlText(result.period.from) + " – " + htmlText(result.period.to) + "</span>" +
      "<h1>" + t("rankHeading") + '</h1><p class="sub">' + t("rankLead", { n: result.participants }) + "</p></div>" + controls +
      (rows
        ? '<ol class="table people"><li class="thead"><span>#</span><span></span><span>' + t("colPlayer") + "</span><span></span><span>" + t("metricTokens") + "</span><span>" + t("metricCost") + "</span></li>" + rows + more + "</ol>"
        : '<p class="empty">' + t("empty") + "</p>") +
      '<div class="lower"><section class="box"><h2>' + t("leaguesTitle") + '</h2><p class="quiet">' + t("leaguesText") + "</p></section>" +
      '<section class="box cta"><h2>' + t("joinTitle") + '</h2><p class="quiet">' + t("joinText") + '</p><a class="primary small" href="' + sitePath(locale, "download") + '">' + t("downloads") + "</a></section></div>",
  });
}

// ---- Models ----

const MODEL_MAKERS = ["all", "claude", "gpt", "gemini", "others"] as const;
const NAMED_MAKERS = ["claude", "gpt", "gemini"];

/** The models board: this month, last month or the last 7 days; by tokens, people or cost; over every maker or one. */
export async function modelsPage(env: Env, locale: SiteLocale, url: URL): Promise<Response> {
  const t = textIn(locale);
  const period = pick(url, "period", MODEL_PERIODS);
  const metric = pick(url, "metric", MODEL_METRICS);
  const maker = pick(url, "maker", MODEL_MAKERS);
  const board: ModelBoard = await modelBoard(env, period, metric as ModelMetric, utcDay(Date.now()));
  const values = { period, metric, maker };
  const defaults = { period: "month", metric: "tokens", maker: "all" };
  const link = (change: Partial<typeof values>) => sitePath(locale, "models") + queryOf({ ...values, ...change }, defaults);
  const periodLabels: Record<ModelPeriod, string> = { month: t("periodMonth"), "last-month": t("periodLastMonth"), week: t("periodSeven") };
  const metricLabels: Record<ModelMetric, string> = { tokens: t("metricTokens"), users: t("metricUsers"), cost: t("metricCost") };
  const controls = '<div class="controls"><div class="seg">' + MODEL_PERIODS.map((value) => choice(link({ period: value }), periodLabels[value], value === period)).join("") + "</div>" +
    '<div class="seg">' + MODEL_METRICS.map((value) => choice(link({ metric: value }), metricLabels[value], value === metric)).join("") + "</div>" +
    '<div class="chips">' + MODEL_MAKERS.map((value) => choice(link({ maker: value }), value === "all" ? t("allModels") : value === "others" ? t("others") : makerLogo(value, 14) + makerName(t, value), value === maker)).join("") + "</div></div>";
  const models = board.models.filter((model) => maker === "all" || (maker === "others" ? !NAMED_MAKERS.includes(model.family) : model.family === maker));
  const share = (tokens: number) => (tokens / Math.max(1, board.total_tokens)) * 100;
  const move = (model: (typeof models)[number]) => (board.compared ? moveBadge(model.rank, model.previous_rank) : "");
  const podium = models.slice(0, 3).map((model, index) => '<article class="pod p' + (index + 1) + '"><div class="pod-top"><span class="pod-rank num">' + model.rank + "</span>" + move(model) + "</div>" +
    '<div class="pod-name">' + makerLogo(model.family, 22) + "<div><b>" + htmlText(model.model) + "</b><small>" + makerName(t, model.family) + "</small></div></div>" +
    '<div class="pod-tokens num">' + tokensText(model.tokens) + "<small>" + t("tokensWord") + "</small></div>" +
    '<div class="pod-share"><i style="width:' + share(model.tokens) + '%"></i></div>' +
    "<dl><div><dt>" + t("ofAll") + '</dt><dd class="num">' + Math.round(share(model.tokens)) + "%</dd></div><div><dt>" + t("metricUsers") + '</dt><dd class="num">' + t("people", { n: model.users }) +
    "</dd></div><div><dt>" + t("metricCost") + '</dt><dd class="num">' + moneyText(model.cost_usd) + "</dd></div></dl></article>").join("");
  const rest = models.slice(3);
  const widest = Math.max(1, ...rest.map((model) => model.tokens));
  const rows = rest.map((model) => '<li class="row"><span class="rk num">' + model.rank + "</span>" + (move(model) || "<span></span>") +
    '<span class="mdl">' + makerLogo(model.family, 18) + "<b>" + htmlText(model.model) + "</b><small>" + makerName(t, model.family) + "</small></span>" +
    '<span class="bar"><i style="width:' + (model.tokens / widest) * 100 + "%;background:" + makerColor(model.family) + '"></i></span>' +
    '<span class="num t">' + tokensText(model.tokens) + '</span><span class="num u">' + t("people", { n: model.users }) + '</span><span class="num c">' + moneyText(model.cost_usd) + "</span></li>").join("");
  const other = maker === "all" && board.other.models > 0
    ? '<li class="row other"><span></span><span></span><span class="mdl quiet">' + t("otherModels", { n: board.other.models, tokens: tokensText(board.other.tokens) }) + "</span></li>"
    : "";
  const makers = board.makers.filter((part) => part.tokens > 0);
  const shareCard = makers.length
    ? '<section class="share"><h2>' + t("makerShare") + '</h2><div class="share-bar">' + makers.map((part) => '<i style="flex:' + part.tokens + ";background:" + makerColor(part.family) + '"></i>').join("") + "</div><ul>" +
      makers.map((part) => "<li>" + makerLogo(part.family, 16) + "<span>" + makerName(t, part.family) + '</span><b class="num">' + shareText(share(part.tokens)) + "</b></li>").join("") + "</ul></section>"
    : "";
  return sitePage({
    locale, page: "models", title: t("modelsPageTitle"), description: t("modelsPageDescription"),
    body: '<div class="head"><div><span class="eyebrow">' + periodLabels[period] + " · " + htmlText(board.window.from) + " – " + htmlText(board.window.to) + "</span>" +
      "<h1>" + t("modelsHeading") + "<br><em>" + t("modelsEmphasis") + '</em></h1><p class="sub">' + t("modelsLead", { n: board.participants }) + "</p></div>" + shareCard + "</div>" + controls +
      (models.length
        ? '<div class="podium">' + podium + "</div>" + (rows || other
          ? '<ol class="table models"><li class="thead"><span>#</span><span></span><span>' + t("colModel") + "</span><span></span><span>" + t("metricTokens") + "</span><span>" + t("metricUsers") + "</span><span>" + t("metricCost") + "</span></li>" + rows + other + "</ol>"
          : "")
        : '<p class="empty">' + t("empty") + "</p>") +
      '<p class="fine">' + t("modelsFine") + "</p>",
  });
}


// ---- Skills ----

const CATEGORY_LABELS: Record<string, Copy> = {
  all: "catAll", dev: "catDev", design: "catDesign", agents: "catAgents", productivity: "catProductivity", marketing: "catMarketing",
  media: "catMedia", data: "catData", science: "catScience", security: "catSecurity", collection: "catCollection", other: "catOther",
};

/** A thin line of a category's total stars by day; nothing until there are two days. */
function sparkline(series: number[]) {
  if (series.length < 2) return '<span></span>';
  const low = Math.min(...series);
  const high = Math.max(...series);
  const points = series.map((value, index) => (index / (series.length - 1)) * 96 + 2 + "," + (24 - ((value - low) / Math.max(1, high - low)) * 20)).join(" ");
  return '<svg class="spark" viewBox="0 0 100 28" aria-hidden="true"><polyline points="' + points + '"/></svg>';
}

const compact = (value: number) => (value >= 1000 ? tokensText(value) : String(Math.round(value)));

/** Public GitHub skill repositories: rising over the week or month, by category, new and promising, and the most starred. */
export async function skillsPage(env: Env, locale: SiteLocale, url: URL): Promise<Response> {
  const t = textIn(locale);
  const period = pick(url, "period", SKILL_PERIODS);
  const category = pick(url, "category", SKILL_CATEGORIES);
  const board = await skillBoard(env, period, category, Date.now());
  const values = { period, category };
  const defaults = { period: "week", category: "all" };
  const link = (change: Partial<typeof values>) => sitePath(locale, "skills") + queryOf({ ...values, ...change }, defaults);
  const day = (value: string) => new Date(value + "T00:00:00Z").toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const label = (name: string) => t(CATEGORY_LABELS[name] ?? "catOther");
  const controls = '<div class="controls"><div class="seg">' + choice(link({ period: "week" }), t("skillsWeek"), period === "week") + choice(link({ period: "month" }), t("skillsMonth"), period === "month") + "</div>" +
    '<div class="chips">' + SKILL_CATEGORIES.map((name) => choice(link({ category: name }), label(name), name === category)).join("") + "</div></div>";
  if (!board) {
    return sitePage({ locale, page: "skills", title: t("skillsPageTitle"), description: t("skillsPageDescription"),
      body: '<div class="page-head"><h1>' + t("skillsHeading") + " <em>" + t("skillsEmphasis") + '</em></h1></div><p class="empty">' + t("gathering") + "</p>" });
  }
  const who = (skill: Skill) => '<a class="skill-who" href="https://github.com/' + htmlText(skill.name) + '" rel="noopener">' +
    '<img class="face" src="' + htmlText((skill.avatar ?? "") + ((skill.avatar ?? "").includes("?") ? "&" : "?") + "s=64") + '" alt="" width="32" height="32" loading="lazy">' +
    "<span><b>" + htmlText(skill.name.split("/")[1] ?? skill.name) + "</b><small>" + htmlText(skill.name.split("/")[0] ?? "") + " · " + label(skill.category) + "</small></span></a>";
  const gain = (skill: Skill) => board.covered > 0
    ? '<span class="gain num">+' + compact(skill.gain) + "</span>"
    : '<span class="gain num">' + t("perDay", { n: compact(skill.perDay) }) + "</span>";
  const rising = board.rising.map((skill, index) => '<li class="srow"><span class="rk num">' + (index + 1) + "</span>" + who(skill) +
    '<span class="desc">' + htmlText(skill.description ?? "") + "</span>" + gain(skill) + '<span class="stars num">★ ' + compact(skill.stars) + "</span></li>").join("");
  const categories = board.categories.map((entry) => '<a class="cat" href="' + htmlText(link({ category: entry.category as (typeof SKILL_CATEGORIES)[number] })) + '"' + (entry.category === category ? ' aria-current="true"' : "") + ">" +
    "<span><b>" + label(entry.category) + "</b><small>" + t("repos", { n: entry.count }) + " · ★ " + compact(entry.stars) + "</small></span>" + sparkline(entry.series) +
    (board.covered > 0 ? '<span class="gain num">+' + compact(entry.gain) + "</span>" : "<span></span>") + "</a>").join("");
  const reasons = (skill: Skill) => [
    skill.lists > 0 ? t("inLists", { n: skill.lists }) : "",
    skill.hnPoints > 0 ? t("hn", { n: skill.hnPoints }) : "",
    skill.redditPoints > 0 ? t("reddit", { n: compact(skill.redditPoints) }) : "",
    skill.followers >= 500 ? t("followers", { n: compact(skill.followers) }) : "",
    "★ " + t("perDay", { n: compact(skill.perDay) }),
  ].filter(Boolean).map((reason) => "<span>" + reason + "</span>").join("");
  const fresh = board.fresh.map((skill) => '<article class="fresh">' + who(skill) + "<p>" + htmlText(skill.description ?? "") + "</p>" +
    '<div class="why">' + reasons(skill) + '</div><div class="fresh-foot"><span>' + t("madeOn", { date: day(skill.created) }) + '</span><b class="num">★ ' + compact(skill.stars) + "</b></div></article>").join("");
  const top = board.top.map((skill, index) => '<li class="srow"><span class="rk num">' + (index + 1) + "</span>" + who(skill) +
    '<span class="desc">' + htmlText(skill.description ?? "") + '</span><span></span><span class="stars num">★ ' + compact(skill.stars) + "</span></li>").join("");
  return sitePage({
    locale, page: "skills", title: t("skillsPageTitle"), description: t("skillsPageDescription"),
    body: SKILLS_STYLE + '<div class="page-head"><span class="eyebrow">GitHub · ' + day(board.last) + "</span><h1>" + t("skillsHeading") + " <em>" + t("skillsEmphasis") + "</em></h1>" +
      '<p class="sub">' + t("skillsLead", { n: board.tracked.toLocaleString("en-US"), first: day(board.first) }) + "</p></div>" + controls +
      '<div class="skills-grid"><section class="box"><h2>' + t("risingTitle") + '</h2><p class="quiet">' + (board.covered > 0 ? t("risingSince", { n: board.covered }) : t("risingPace")) + '</p><ol class="slist">' + rising + "</ol></section>" +
      '<section class="box"><h2>' + t("categoriesTitle") + '</h2><div class="cats">' + categories + "</div></section></div>" +
      '<section class="fresh-wrap"><h2>' + t("freshTitle") + '</h2><p class="quiet">' + t("freshLead", { n: NEW_DAYS }) + '</p><div class="fresh-grid">' + fresh + "</div></section>" +
      '<section class="box"><h2>' + t("topTitle") + '</h2><ol class="slist">' + top + "</ol></section>" +
      '<p class="fine">' + t("skillsFine") + "</p>",
  });
}

const SKILLS_STYLE = "<style>" + [
  ".skills-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px;align-items:start}",
  ".box>h2,.fresh-wrap>h2{font-size:20px;margin:0}.box>.quiet,.fresh-wrap>.quiet{margin:4px 0 12px;font-size:13.5px;color:var(--muted)}",
  ".slist{list-style:none;margin:0;padding:0}.srow{display:grid;grid-template-columns:28px minmax(0,190px) minmax(0,1fr) auto 70px;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line)}",
  ".srow .rk{font-size:19px}.skill-who{display:flex;align-items:center;gap:10px;min-width:0;text-decoration:none}.skill-who b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".skill-who>span{min-width:0}.skill-who small{display:block;color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.skill-who:hover b{color:var(--accent-2)}",
  ".srow .desc{color:var(--text-2);font-size:13px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
  ".gain{color:#4FD18B;font-size:18px;white-space:nowrap}.stars{text-align:right;color:var(--text-2);font-size:16px;white-space:nowrap}",
  ".cats{display:grid;gap:6px}.cat{display:grid;grid-template-columns:minmax(0,1fr) 90px auto;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--panel-2);text-decoration:none;border:1px solid transparent}",
  ".cat:hover,.cat[aria-current]{border-color:var(--accent)}.cat b{display:block;font-size:14.5px}.cat small{color:var(--muted);font-size:12px}",
  ".spark{width:90px;height:28px}.spark polyline{fill:none;stroke:var(--accent-2);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.spark circle{fill:var(--accent-2)}",
  ".fresh-wrap{margin:28px 0}.fresh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}",
  ".fresh{display:flex;flex-direction:column;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px 18px}",
  ".fresh p{margin:0;color:var(--text-2);font-size:13.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}",
  ".why{display:flex;flex-wrap:wrap;gap:6px}.why span{font-size:12px;font-weight:700;color:var(--accent-2);background:rgb(123 97 255/.12);padding:3px 8px;border-radius:999px}",
  ".fresh-foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;color:var(--muted);font-size:12.5px}.fresh-foot b{font-size:18px;color:var(--text)}",
  "@media (max-width:900px){.skills-grid,.fresh-grid{grid-template-columns:minmax(0,1fr)}}",
  "@media (max-width:640px){.srow{grid-template-columns:24px minmax(0,1fr) auto;grid-template-areas:'rk who gain' 'rk desc stars'}.srow .rk{grid-area:rk}.srow .skill-who{grid-area:who}.srow .desc{grid-area:desc}.srow .gain{grid-area:gain;text-align:right}.srow .stars{grid-area:stars}.srow>span:empty{display:none}}",
].join("") + "</style>";


// ---- Downloads ----

/** Every installer, the one for this computer brought forward by the page's script, and how the first run goes. */
export async function downloadPage(locale: SiteLocale): Promise<Response> {
  const t = textIn(locale);
  const release = await latestRelease().catch(() => null);
  const link = (target: DownloadTarget, title: string, detail: string) =>
    '<a class="dl" id="download-' + target + '" href="/download/' + target + '"><b>' + title + "</b><span>" + detail + "</span></a>";
  const integrations = t("integrations").replace("{herdr}", '<a href="https://github.com/quddlr9015/herdr-bellwether">Herdr</a>');
  const step = (title: Copy, text: Copy) => "<div><b>" + t(title) + "</b>" + t(text) + "</div>";
  return sitePage({
    locale, page: "download", title: t("downloadPageTitle"), description: t("description"),
    body: '<div class="page-head"><span class="eyebrow">' + (release ? t("version") + " " + htmlText(release.version) + " · " : "") + t("free") + "</span>" +
      "<h1>" + t("downloads") + '</h1><p class="sub">' + t("downloadLead") + "</p></div>" +
      '<div class="dlgrid" id="downloads">' +
      link("mac-arm64", t("macArm"), t("m1")) + link("mac-x64", t("macIntel"), "DMG") + link("win-x64", "Windows x64", t("installer")) + link("win-arm64", "Windows ARM", t("installer")) +
      link("linux-x64", "Linux x64", "AppImage") + link("linux-arm64", "Linux ARM", "AppImage") + link("deb-x64", "Debian / Ubuntu x64", ".deb") + link("deb-arm64", "Debian / Ubuntu ARM", ".deb") +
      "</div>" +
      '<div class="steps">' + step("step1", "step1Text") + step("step2", "step2Text") + step("step3", "step3Text") + "</div>" +
      '<p class="note">' + t("macWinNote") + '</p><p class="note">' + t("linuxNote") + '</p><p class="note">' + integrations + "</p>",
  });
}

