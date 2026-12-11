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
:root{color-scheme:light;--page:#FFFDFB;--panel:#FFFFFF;--panel-2:#F7F3F0;--line:#EEE7E2;--text:#1F1A18;--text-2:#5E5551;--muted:#9A908A;--accent:#F07A5A;--accent-2:#D5603F;--soft:rgb(240 122 90/.10);--ink:#1F1A18;--on-ink:#FFFFFF;--gold:#E9A93A;--up:#2E9E66;--down:#D9485F;--shadow:0 1px 2px rgb(40 20 10/.04),0 12px 32px -16px rgb(40 20 10/.16);--room:url(/art/room.webp)}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--page:#17131D;--panel:#221C2A;--panel-2:#2B2434;--line:#362E40;--text:#F4EFF4;--text-2:#CFC4D0;--muted:#988D9C;--accent:#FF9A7A;--accent-2:#FFB39A;--soft:rgb(255 154 122/.14);--ink:#F4EFF4;--on-ink:#17131D;--gold:#F2C15B;--up:#5FD39A;--down:#FF7A8C;--shadow:0 1px 2px rgb(0 0 0/.3),0 14px 34px -18px rgb(0 0 0/.7);--room:url(/art/room-night.webp)}}
body{margin:0;font:17px/1.6 "Pretendard Variable","Apple SD Gothic Neo",system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--text);background:var(--page);overflow-wrap:anywhere;overflow-x:hidden}
html:lang(ko) body{word-break:keep-all}
a{color:inherit}
::selection{background:var(--soft)}
.num{font-family:"Pretendard Variable",sans-serif;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.wrap{max-width:1120px;margin:0 auto;padding:0 28px}
header{display:flex;align-items:center;gap:12px;padding:16px 0;font-weight:700;font-size:17px}
header img{width:34px;height:34px;object-fit:contain}
.brand{display:flex;align-items:center;gap:8px;text-decoration:none;line-height:1.2;letter-spacing:-.01em}
.language-picker{position:relative;margin-inline-start:auto;font-size:14px;font-weight:600;white-space:nowrap}
header nav + .language-picker{margin-inline-start:8px}
.language-picker summary{display:flex;align-items:center;gap:7px;min-height:38px;cursor:pointer;border-radius:999px;padding:6px 12px;list-style:none;color:var(--text-2)}
.language-picker summary:hover{background:var(--panel-2)}
.language-picker summary::-webkit-details-marker{display:none}
.language-picker summary::after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg);margin-inline-start:2px}
.language-picker[open] summary::after{transform:rotate(225deg)}
.language-menu{position:absolute;z-index:3;inset-inline-end:0;top:calc(100% + 6px);min-width:132px;padding:6px;background:var(--panel);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow)}
.language-menu a{display:block;padding:6px 12px;text-decoration:none;border-radius:10px}
.language-menu a:hover,.language-menu a[aria-current]{background:var(--panel-2)}
a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
header nav{margin-left:auto;display:flex;gap:2px;font-weight:600;font-size:15px}
header nav a{text-decoration:none;color:var(--text-2);padding:6px 12px;border-radius:999px}
header nav a:hover{color:var(--text);background:var(--panel-2)}
nav a[aria-current]{color:var(--text);background:var(--panel-2)}
.eyebrow{display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border-radius:999px;background:var(--panel-2);color:var(--text-2);font-weight:600;font-size:13.5px}
h1{font-size:56px;line-height:1.12;letter-spacing:-.035em;font-weight:800;margin:20px 0 16px}
h1 em,h2 em{font-style:normal;color:var(--muted)}
.primary{display:inline-flex;align-items:center;justify-content:center;gap:10px;background:var(--ink);color:var(--on-ink);text-decoration:none;font-weight:700;font-size:16px;padding:13px 24px;border-radius:999px;transition:transform .15s,opacity .15s}
.primary:hover{transform:translateY(-1px);opacity:.9}
.ghost{display:inline-flex;align-items:center;padding:13px 22px;border-radius:999px;background:rgb(255 255 255/.85);color:#1F1A18;text-decoration:none;font-weight:700;font-size:16px;backdrop-filter:blur(8px)}
.ghost[hidden]{display:none}
.meta{margin-top:16px;font-size:14px;color:var(--muted)}
.meta a{color:var(--text-2)}
/* The home page's stage: the felt room across the page, softly out of focus, the seven monsters sharp on its floor. */
.stage{position:relative;overflow:hidden;width:calc(100vw - 24px);margin-left:calc(50% - 50vw + 12px);height:min(760px,calc(100vh - 80px));min-height:600px;border-radius:32px;isolation:isolate}
.stage::before{content:"";position:absolute;inset:-12px;z-index:-2;background:var(--room) center 64%/cover;filter:blur(3px) saturate(1.05)}
.stage::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgb(70 30 20/.34),rgb(70 30 20/.08) 48%,transparent 62%)}
.stage-copy{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;padding:40px 24px 0;color:#fff}
.wordmark{margin:0;font-size:clamp(60px,11vw,168px);line-height:.95;font-weight:800;letter-spacing:-.055em;text-shadow:0 4px 30px rgb(80 30 20/.25)}
.stage h1{font-size:clamp(19px,2vw,24px);font-weight:600;letter-spacing:-.01em;margin:16px 0 22px;text-shadow:0 2px 12px rgb(80 30 20/.3)}
.actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.stage .primary{background:#1F1A18;color:#fff}
.total{margin-top:16px;padding:5px 14px;border-radius:999px;background:rgb(255 255 255/.22);backdrop-filter:blur(8px);font-size:13.5px;font-weight:600}
.total b{font-size:15px}
.crew{position:absolute;left:0;right:0;bottom:6%;height:min(40%,16vw);display:flex;justify-content:center;align-items:flex-end;padding:0 4%}
.crew img{width:auto;height:72%;margin:0 -.6%;filter:drop-shadow(0 14px 12px rgb(60 25 15/.3));transform-origin:50% 100%;animation:breathe 3.4s ease-in-out infinite}
.crew img:nth-child(2),.crew img:nth-child(6){height:86%;animation-delay:-1.2s}.crew img:nth-child(3),.crew img:nth-child(5){height:92%;animation-delay:-2.3s}.crew img:nth-child(4){height:100%;z-index:1}
@keyframes breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.03,.97) translateY(1px)}}
@media (prefers-reduced-motion:reduce){.crew img{animation:none}}
.statement{max-width:640px;margin:88px auto 72px;text-align:center}
.statement p{margin:0 0 14px;font-size:24px;line-height:1.55;font-weight:600;letter-spacing:-.015em}
.statement small{color:var(--muted);font-size:14px}
section{padding:80px 0;border-top:1px solid var(--line)}
h2{font-size:40px;line-height:1.15;letter-spacing:-.03em;font-weight:800;margin:0 0 14px}
.sub{font-size:18px;color:var(--text-2);margin:0 0 40px;max-width:640px}
.dl{display:block;text-decoration:none;background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:18px 20px;transition:transform .15s,box-shadow .15s}
.dl:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.dl b{display:block;font-size:16px;font-weight:700}
.dl span{font-size:14px;color:var(--muted)}
.note{font-size:14px;color:var(--muted);margin-top:16px;max-width:760px}
.note a{color:var(--text-2)}
footer{padding:28px 0 48px;font-size:14px;color:var(--muted);display:flex;gap:18px;flex-wrap:wrap;border-top:1px solid var(--line)}
.logo{display:inline-grid;place-items:center;flex:none;vertical-align:-3px}.logo svg{width:100%;height:100%}
.quiet{color:var(--text-2);font-size:15px;margin:8px 0 0}
.primary.small{font-size:15px;padding:10px 20px;margin-top:14px}
.teasers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:52px 16px;padding:52px 0 88px}
.skill-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}.skill-list li{display:flex;align-items:center;gap:10px;min-width:0;font-size:15px}
.skill-list b{flex:1;min-width:0;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.skill-list .num{color:var(--up);font-size:15px;white-space:nowrap}.skill-list .face{border-radius:8px}
.app-intro{border-top:0;padding:16px 0 40px;text-align:center}.app-intro .sub{margin:0 auto 40px}
.features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;text-align:left}
.feature{margin:0;display:flex;flex-direction:column;gap:18px}
.shot{border-radius:28px;background:var(--panel-2);padding:22px 22px 0;overflow:hidden;height:440px}
.shot img{display:block;width:100%;height:auto;border-radius:18px 18px 0 0;box-shadow:0 12px 30px -12px rgb(40 20 10/.25)}
.feature figcaption{padding:0 6px}.feature b{display:block;font-size:19px;font-weight:700;margin-bottom:4px}.feature span{color:var(--text-2);font-size:15px}
.teaser{position:relative;display:flex;flex-direction:column;text-decoration:none;background:var(--panel);border:1px solid var(--line);border-radius:28px;padding:24px 26px;box-shadow:var(--shadow);transition:transform .2s}
.teaser:hover{transform:translateY(-3px)}.teaser>small{color:var(--muted);font-size:13px;font-weight:600;margin-bottom:12px}
.teaser .peek{position:absolute;top:-34px;right:22px;width:auto;height:58px;transition:transform .2s;filter:drop-shadow(0 4px 4px rgb(60 25 15/.18))}
.teaser:hover .peek{transform:translateY(-4px) rotate(-4deg)}
.teaser .big{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:700;overflow-wrap:anywhere}
.teaser .huge{font-size:42px;line-height:1.1;margin-top:8px}.teaser .unit{font:600 14px "Pretendard Variable",sans-serif;color:var(--muted);margin-left:6px;letter-spacing:0}
.teaser .go{margin-top:auto;padding-top:16px;color:var(--text-2);font-weight:600;font-size:14px}
.trio{display:flex;gap:6px}.trio span{flex:1;min-width:0;padding:8px 10px;border-radius:14px;background:var(--panel-2);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.trio small{display:block;color:var(--muted);font-size:12px}.trio b{display:block;font-size:22px}
.page-head{padding:40px 0 24px}.page-head h1,.head h1{font-size:48px;margin:14px 0 10px}
.head{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:48px;align-items:end;padding:40px 0 24px}
.head .sub,.page-head .sub{margin:0}
.share{background:var(--panel);border:1px solid var(--line);border-radius:24px;padding:18px 20px;box-shadow:var(--shadow)}.share h2{margin:0 0 12px;font-size:13px;color:var(--muted);font-weight:600;letter-spacing:0}
.share-bar{display:flex;height:10px;border-radius:5px;overflow:hidden;gap:2px}.share-bar i{display:block}
.share ul{list-style:none;padding:0;margin:14px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;font-size:14px}.share li{display:flex;align-items:center;gap:8px}.share li b{margin-left:auto;font-size:16px}
.controls{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;padding:20px 0 22px;border-top:1px solid var(--line)}
.seg{display:inline-flex;padding:4px;border-radius:999px;background:var(--panel-2)}
.seg a{text-decoration:none;color:var(--text-2);font-size:14px;font-weight:600;padding:6px 14px;border-radius:999px}.seg a[aria-current]{background:var(--panel);color:var(--text);box-shadow:0 1px 3px rgb(0 0 0/.1)}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}.chips a{display:inline-flex;align-items:center;gap:6px;text-decoration:none;padding:6px 12px;border:1px solid var(--line);border-radius:999px;font-size:13px;font-weight:600;color:var(--text-2)}
.chips a[aria-current]{border-color:var(--ink);background:var(--ink);color:var(--on-ink)}
.podium{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.pod{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:26px;padding:22px 24px 20px;overflow:hidden;box-shadow:var(--shadow)}
.pod.p1{--medal:var(--gold)}.pod.p2{--medal:#A9B3BF}.pod.p3{--medal:#D9935F}
.pod-top{display:flex;align-items:center;justify-content:space-between}.pod-rank{font-size:40px;line-height:1;color:var(--medal)}
.pod-name{display:flex;align-items:center;gap:10px;margin:14px 0 10px}.pod-name b{display:block;font-size:18px;overflow-wrap:anywhere}.pod-name small{color:var(--muted);font-size:13px}
.pod-tokens{font-size:44px;line-height:1}.pod-tokens small{font:600 14px "Pretendard Variable",sans-serif;color:var(--muted);margin-left:6px;letter-spacing:0}
.pod-share{height:6px;border-radius:3px;background:var(--panel-2);margin:14px 0;overflow:hidden}.pod-share i{display:block;height:100%;background:var(--medal);border-radius:3px}
.pod dl{display:grid;grid-template-columns:repeat(3,1fr);margin:0;gap:8px}.pod dt{font-size:12px;color:var(--muted)}.pod dd{margin:0;font-size:19px}
.chg{font-family:"Pretendard Variable",sans-serif;font-weight:700;font-size:12.5px;line-height:1.5;padding:1px 8px;border-radius:999px;justify-self:start;align-self:center}
.chg.up{color:var(--up);background:rgb(46 158 102/.10)}.chg.down{color:var(--down);background:rgb(217 72 95/.10)}.chg.same{color:var(--muted)}.chg.new{color:var(--on-ink);background:var(--ink);font-size:11px}
.table{margin:22px 0 0;padding:0;list-style:none;background:var(--panel);border:1px solid var(--line);border-radius:26px;overflow:hidden;box-shadow:var(--shadow)}
.thead,.row{display:grid;align-items:center;gap:12px;padding:0 22px}.models .thead,.models .row{grid-template-columns:44px 52px minmax(0,1.4fr) minmax(0,1fr) 84px 66px 96px}
.people .thead,.people .row{grid-template-columns:44px 52px minmax(0,1.6fr) minmax(0,1fr) 90px 96px}
.thead{height:44px;font-size:12px;color:var(--muted);font-weight:600;border-bottom:1px solid var(--line)}.thead span:nth-child(n+5){text-align:right}
.row{min-height:60px}.row+.row,.table li+li{border-top:1px solid var(--line)}.row:hover{background:var(--panel-2)}.row.other{min-height:46px}
.rk{font-size:19px;color:var(--muted)}
.mdl,.who{display:flex;align-items:center;gap:10px;min-width:0}.mdl b,.who b{font-size:16px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mdl small{color:var(--muted);font-size:12.5px;white-space:nowrap}
.who small{display:flex;align-items:center;gap:5px;color:var(--muted);font-size:12.5px}.face{border-radius:12px;object-fit:cover;background:var(--panel-2);flex:none}
.bar{height:8px;border-radius:4px;background:var(--panel-2);overflow:hidden}.bar i{display:block;height:100%;border-radius:4px;background:var(--accent)}
.row .t{text-align:right;font-size:19px}.row .u,.row .c{text-align:right;font-size:16px;color:var(--text-2)}
.more{display:block;text-align:center;padding:14px;color:var(--text-2);font-weight:600;font-size:14px}
.lower{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;margin-top:16px}.box{background:var(--panel);border:1px solid var(--line);border-radius:26px;padding:22px 24px;box-shadow:var(--shadow)}
.box h2{font-size:18px;margin:0 0 4px;letter-spacing:-.01em}.cta{background:var(--panel-2);box-shadow:none}
.empty{padding:48px 0;text-align:center;color:var(--text-2)}.fine{color:var(--muted);font-size:13px;margin:22px 0 0;max-width:760px}
.dlgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}.dl.main{grid-column:span 2;background:var(--ink);border-color:var(--ink);color:var(--on-ink)}.dl.main b{font-size:21px}.dl.main span{color:inherit;opacity:.7}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:22px 0 8px}.steps div{background:var(--panel-2);border-radius:20px;padding:18px 20px;font-size:14.5px;color:var(--text-2)}.steps b{display:block;color:var(--text);font-size:16px;margin-bottom:4px}
main{padding-bottom:48px}
@media (max-width:900px){.head{grid-template-columns:minmax(0,1fr)}.teasers{grid-template-columns:minmax(0,1fr);gap:44px}.features{grid-template-columns:minmax(0,1fr);gap:36px}.shot{height:400px}.podium{grid-template-columns:minmax(0,1fr)}.lower{grid-template-columns:minmax(0,1fr)}h2{font-size:32px}}
@media (max-width:760px){.page-head h1,.head h1{font-size:34px}.chips{margin-left:0}.steps{grid-template-columns:1fr}.dl.main{grid-column:auto}
 .thead{display:none}.models .row,.people .row{grid-template-columns:30px minmax(0,1fr) auto;grid-template-areas:"rk name t" "chg bar u";row-gap:6px;padding:12px 16px}
 .row .rk{grid-area:rk}.row .chg{grid-area:chg}.row .mdl,.row .who{grid-area:name}.row .bar{grid-area:bar}.row .t{grid-area:t}.row .u{grid-area:u}.people .row .c{grid-area:u}.models .row .c,.mdl small{display:none}}
@media (max-width:600px){.wrap{padding:0 20px}header nav{display:none}header nav + .language-picker{margin-inline-start:auto}
 .stage{width:calc(100vw - 16px);margin-left:calc(50% - 50vw + 8px);height:620px;min-height:0;border-radius:26px}.stage-copy{padding-top:32px}.crew{height:min(34%,44vw);bottom:8%}.crew img:nth-child(-n+2),.crew img:nth-child(n+6){display:none}
 .statement{margin:56px auto 48px}.statement p{font-size:19px}section{padding:56px 0}.sub{font-size:16px}}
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
    // With the button naming this computer, the other installers get a button of their own.
    document.querySelector('.ghost')?.removeAttribute('hidden');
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
    '<meta name="theme-color" content="#FFFDFB" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#17131D" media="(prefers-color-scheme: dark)">\n' +
    '<meta name="google-site-verification" content="9kuoI-UR_qHJFxgs3z060Q7wNyVr6sLLbtJ1JnXkGLs">\n' +
    '<link rel="canonical" href="' + canonical + '">\n' + alternatives + "\n" +
    '<link rel="alternate" hreflang="x-default" href="' + SITE_ORIGIN + sitePath(DEFAULT_LOCALE, page) + '">\n' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="Token Monster">\n' +
    '<meta property="og:url" content="' + canonical + '"><meta property="og:locale" content="' + SOCIAL_LOCALES[locale] + '">\n' + socialAlternatives + "\n" +
    '<meta property="og:title" content="' + title + '"><meta property="og:description" content="' + description + '">\n' +
    '<meta property="og:image" content="' + image + '"><meta name="twitter:card" content="summary">\n' +
    '<meta name="twitter:title" content="' + title + '"><meta name="twitter:description" content="' + description + '"><meta name="twitter:image" content="' + image + '">\n' +
    (structuredData ? '<script type="application/ld+json">' + structuredData + "</script>\n" : "") +
    '<link rel="icon" href="' + LOGO_URL + '">\n' +
    '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css">\n' +
    "<style>" + SITE_STYLE + "</style></head><body>\n" +
    '<div class="wrap">\n<header><a class="brand" href="' + sitePath(locale, "home") + '"><img src="' + LOGO_URL + '" alt="" width="34" height="34">Token Monster</a>\n' +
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

/** The seven monsters' sizes (src/assets/art), so their places are kept while they load. */
const MONSTER_SIZES = [[360, 346], [264, 360], [260, 360], [307, 360], [215, 360], [360, 337], [360, 337]] as const;
const monster = (n: number, extra = "") => '<img src="/art/monster-' + n + '.webp" alt="" width="' + MONSTER_SIZES[n]![0] + '" height="' + MONSTER_SIZES[n]![1] + '"' + extra + ">";
/** The seven monsters standing on the felt room's floor, the smallest in front: the order they stand in, left to right. */
const CREW = [2, 0, 1, 4, 3, 5, 6];
/** A monster peeking over the top of a card. */
const peek = (n: number) => monster(n, ' class="peek" loading="lazy" aria-hidden="true"');

/** The app, the download, and a look at each board: this month's top model, top three people and the model rising fastest. */
export async function homePage(env: Env, locale: SiteLocale, negotiated = false): Promise<Response> {
  const t = textIn(locale);
  const today = utcDay(Date.now());
  const [release, models, people, skills] = await Promise.all([
    latestRelease().catch(() => null),
    modelBoard(env, "month", "tokens", today),
    leaderboard(env, SITE_ORIGIN, "month", "tokens", today),
    skillBoard(env, "week", "all", Date.now()).catch(() => null),
  ]);
  const version = release ? t("version") + " " + htmlText(release.version) + " · " : "";
  const gathering = '<p class="quiet">' + t("gathering") + "</p>";

  const top = models.models[0];
  const modelTeaser = '<a class="teaser" href="' + sitePath(locale, "models") + '">' + peek(5) + "<small>" + t("teaserModel") + "</small>" +
    (top ? '<span class="big">' + makerLogo(top.family, 22) + htmlText(top.model) + '</span><div class="num huge">' + Math.round((top.tokens / Math.max(1, models.total_tokens)) * 100) + '%<span class="unit">' + t("teaserShare") + "</span></div>" : gathering) +
    '<span class="go">' + t("seeModels") + "</span></a>";
  const trio = people.entries.slice(0, 3).map((entry) => "<span><small>" + t("place", { n: entry.rank }) + '</small><b class="num">' + tokensText(entry.tokens) + "</b>" + htmlText(entry.login) + "</span>").join("");
  const peopleTeaser = '<a class="teaser" href="' + sitePath(locale, "rank") + '">' + peek(6) + "<small>" + t("teaserPeople") + "</small>" +
    (trio ? '<div class="trio">' + trio + "</div>" : gathering) + '<span class="go">' + t("seeRank") + "</span></a>";
  // The model that climbed most in a week; failing that, one new on the board this week.
  const climbs = models.models.filter((model) => model.previous_rank !== null && model.previous_rank > model.rank)
    .sort((a, b) => (b.previous_rank! - b.rank) - (a.previous_rank! - a.rank));
  const newcomer = models.compared ? models.models.find((model) => model.previous_rank === null) : undefined;
  const riser = climbs[0] ?? newcomer;
  const riserTeaser = '<a class="teaser" href="' + sitePath(locale, "models") + '">' + peek(2) + "<small>" + t("teaserRiser") + "</small>" +
    (riser ? '<span class="big">' + makerLogo(riser.family, 22) + htmlText(riser.model) + " " + moveBadge(riser.rank, riser.previous_rank) + '</span><p class="quiet">' +
      (riser.previous_rank === null ? t("riserNew", { users: riser.users }) : t("riserUp", { n: riser.previous_rank - riser.rank, users: riser.users })) + "</p>" : gathering) +
    '<span class="go">' + t("seeMore") + "</span></a>";
  // The three skills that gained most stars this week, each with how many.
  const risingSkills = (skills?.rising ?? []).slice(0, 3).map((skill) => '<li><img class="face" src="' + htmlText((skill.avatar ?? "") + ((skill.avatar ?? "").includes("?") ? "&" : "?") + "s=48") + '" alt="" width="24" height="24" loading="lazy">' +
    "<b>" + htmlText(skill.name.split("/")[1] ?? skill.name) + '</b><span class="num">' + (skills!.covered > 0 ? "+" + compact(skill.gain) : t("perDay", { n: compact(skill.perDay) })) + " ★</span></li>").join("");
  const skillsTeaser = '<a class="teaser" href="' + sitePath(locale, "skills") + '">' + peek(1) + "<small>" + t("teaserSkills") + "</small>" +
    (risingSkills ? '<ol class="skill-list">' + risingSkills + "</ol>" : gathering) + '<span class="go">' + t("seeSkills") + "</span></a>";
  // What the app looks like: its Today, History and Ranking screens, each with what it shows.
  const screen = (name: string, title: Copy, text: Copy) => '<figure class="feature"><div class="shot"><img src="/art/app-' + name + "-" + locale.toLowerCase() + '.webp" alt="" width="828" height="1520" loading="lazy"></div>' +
    "<figcaption><b>" + t(title) + "</b><span>" + t(text) + "</span></figcaption></figure>";
  const appIntro = '<section class="app-intro"><h2>' + t("appTitle") + '</h2><p class="sub">' + t("appLead") + '</p><div class="features">' +
    screen("today", "featTodayTitle", "featTodayText") + screen("history", "featHistoryTitle", "featHistoryText") + screen("ranking", "featRankTitle", "featRankText") + "</div></section>";

  const canonical = SITE_ORIGIN + sitePath(locale, "home");
  const image = DOCS_URL + "/site-usage-" + locale.toLowerCase() + ".jpg";
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": SITE_ORIGIN + "/#website", url: SITE_ORIGIN + "/", name: "Token Monster", inLanguage: SITE_LOCALES },
      {
        "@type": "SoftwareApplication", "@id": SITE_ORIGIN + "/#app", name: "Token Monster", url: canonical,
        inLanguage: locale, description: siteText(locale, "description"), operatingSystem: ["macOS", "Windows", "Linux"],
        applicationCategory: "UtilitiesApplication", screenshot: image, downloadUrl: SITE_ORIGIN + sitePath(locale, "download"),
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        ...(release ? { softwareVersion: release.version } : {}),
      },
    ],
  }).replace(/</g, "\\u003c");
  const download = sitePath(locale, "download");
  // The app's felt room across the page with all seven monsters on its floor, the name over it and this month's tokens across everyone.
  const crew = CREW.map((n) => monster(n, n === 4 ? ' fetchpriority="high"' : "")).join("");
  const total = models.total_tokens > 0
    ? '<span class="total">' + t("periodMonth") + ' · <b class="num">' + tokensText(models.total_tokens) + "</b> " + t("tokensWord") + "</span>"
    : "";
  return sitePage({
    locale, page: "home", negotiated, structuredData, title: t("title"), description: t("description"),
    body: '<div class="stage"><div class="stage-copy">' +
      '<p class="wordmark" aria-hidden="true">Token Monster</p>' +
      "<h1>" + t("heading") + " " + t("emphasis") + "</h1>" +
      '<div class="actions"><a id="primary" class="primary" href="' + download + '" data-download="' + download + '" data-mac="' + t("mac") + '" data-windows="' + t("windows") + '" data-linux="' + t("linux") + '">' + t("other") + "</a>" +
      '<a class="ghost" href="' + download + '" hidden>' + t("other") + "</a></div>" + total +
      '</div><div class="crew" aria-hidden="true">' + crew + "</div></div>" +
      '<div class="statement"><p>' + t("lead") + '</p><small>' + version + t("free") + " · " + t("supported") + "</small></div>" +
      appIntro +
      '<div class="teasers">' + modelTeaser + peopleTeaser + riserTeaser + skillsTeaser + "</div>",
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
  ".gain{color:var(--up);font-size:18px;white-space:nowrap}.stars{text-align:right;color:var(--text-2);font-size:16px;white-space:nowrap}",
  ".cats{display:grid;gap:6px}.cat{display:grid;grid-template-columns:minmax(0,1fr) 90px auto;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;background:var(--panel-2);text-decoration:none;border:1px solid transparent}",
  ".cat:hover,.cat[aria-current]{border-color:var(--ink)}.cat b{display:block;font-size:14.5px}.cat small{color:var(--muted);font-size:12px}",
  ".spark{width:90px;height:28px}.spark polyline{fill:none;stroke:var(--accent-2);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.spark circle{fill:var(--accent-2)}",
  ".fresh-wrap{margin:28px 0}.fresh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}",
  ".fresh{display:flex;flex-direction:column;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:22px;box-shadow:var(--shadow);padding:16px 18px}",
  ".fresh p{margin:0;color:var(--text-2);font-size:13.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}",
  ".why{display:flex;flex-wrap:wrap;gap:6px}.why span{font-size:12px;font-weight:600;color:var(--text-2);background:var(--panel-2);padding:3px 9px;border-radius:999px}",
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

