/** The public pages: the download page (also the home page Google's sign-in screen links to), league invites and the privacy policy. */
import { parseInviteCode } from "./leagues";

const PAGE_STYLE = "body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:48px auto;padding:0 20px;color:#1b1b1e}h1{font-size:28px}h2{font-size:19px;margin-top:28px}a{color:#17794c}";

const APP_REPO = "quddlr9015/league-of-tokens";
const RELEASES_URL = `https://github.com/${APP_REPO}/releases/latest`;
/** The mascot, as the GitHub organization's picture; the invite page still shows it. */
const MASCOT_URL = "https://avatars.githubusercontent.com/u/365894018?s=256";
/** The home page's pictures: the app's logo, its tier emblems and screens, served from the desktop app's repository. */
const DOCS_URL = `https://raw.githubusercontent.com/${APP_REPO}/main/docs`;
const LOGO_URL = `${DOCS_URL}/logo.png`;
/** The tiers as the app ranks them: each one's id, name and the share of the month's worldwide board it covers. */
const TIERS = [
  ["iron", "Iron", ""], ["bronze", "Bronze", "88%"], ["silver", "Silver", "70%"], ["gold", "Gold", "50%"], ["platinum", "Platinum", "35%"],
  ["emerald", "Emerald", "22%"], ["diamond", "Diamond", "12%"], ["master", "Master", "6%"], ["grandmaster", "Grandmaster", "3%"], ["challenger", "Challenger", "1%"],
] as const;

/** What each download link names, as the end of the release file's name. */
export const DOWNLOADS = {
  "mac-arm64": "-mac-arm64.dmg",
  "mac-x64": "-mac-x64.dmg",
  win: "-win.exe",
  "win-x64": "-win-x64.exe",
  "win-arm64": "-win-arm64.exe",
  "linux-x64": "-linux-x86_64.AppImage",
  "linux-arm64": "-linux-arm64.AppImage",
  "deb-x64": "-linux-amd64.deb",
  "deb-arm64": "-linux-arm64.deb",
} as const;
export type DownloadTarget = keyof typeof DOWNLOADS;

interface LatestRelease {
  version: string;
  assets: { name: string; url: string }[];
}

/** The newest desktop release from GitHub, cached at the edge for 10 minutes; null when GitHub cannot answer. */
export async function latestRelease(): Promise<LatestRelease | null> {
  const response = await fetch(`https://api.github.com/repos/${APP_REPO}/releases/latest`, {
    headers: { accept: "application/vnd.github+json", "user-agent": "league-of-tokens-server" },
    cf: { cacheTtl: 600, cacheEverything: true },
  });
  if (!response.ok) return null;
  const release = (await response.json()) as { tag_name: string; assets: { name: string; browser_download_url: string }[] };
  return {
    version: release.tag_name.replace(/^v/, ""),
    assets: release.assets.map((asset) => ({ name: asset.name, url: asset.browser_download_url })),
  };
}

/** Sends a download link to the matching file of the newest release, or to the releases page when it has none. */
export async function downloadRedirect(target: DownloadTarget): Promise<Response> {
  const release = await latestRelease();
  const asset = release?.assets.find((item) => item.name.endsWith(DOWNLOADS[target]));
  return Response.redirect(asset?.url ?? RELEASES_URL, 302);
}

const page = (title: string, body: string) =>
  new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${PAGE_STYLE}</style></head><body>${body}</body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" },
  });

const HOME_STYLE = `
*{box-sizing:border-box}
:root{--page:#0E0F15;--panel:#1B1D26;--panel-2:#242733;--line:#2B2E3B;--text:#ECEDF3;--text-2:#A8ABBA;--muted:#737788;--accent:#7B61FF;--accent-2:#B9A9FF;--win:#5383E8;--gold:#EFB94B}
body{margin:0;font:17px/1.6 Pretendard,"Apple SD Gothic Neo",system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--text);word-break:keep-all;
  background:radial-gradient(70% 45% at 85% 0%,rgb(123 97 255/.30),transparent 62%),radial-gradient(60% 40% at 0% 38%,rgb(83 131 232/.14),transparent 62%),var(--page)}
a{color:inherit}
.num{font-family:"Barlow Condensed",Pretendard,sans-serif;font-weight:800;font-variant-numeric:tabular-nums}
.wrap{max-width:1120px;margin:0 auto;padding:0 28px}
header{display:flex;align-items:center;gap:12px;padding:22px 0;font-weight:800;font-size:18px}
header img{width:34px;height:34px;border-radius:9px}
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
.device img{display:block;width:100%}
section{padding:80px 0;border-top:1px solid var(--line)}
h2{font-size:44px;line-height:1.15;letter-spacing:-.03em;font-weight:900;margin:0 0 14px}
.sub{font-size:19px;color:var(--text-2);margin:0 0 40px;max-width:640px}
.ladder{display:grid;grid-template-columns:repeat(10,1fr);gap:8px;align-items:end}
.tier{text-align:center}
.tier img{width:100%;max-width:104px;aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 12px 18px rgb(0 0 0/.5))}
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
@media (max-width:900px){.hero,.split{grid-template-columns:minmax(0,1fr)}h1{font-size:48px}h2{font-size:34px}.ladder{grid-template-columns:repeat(5,1fr);row-gap:22px}.split .device{order:-1}}
@media (max-width:600px){.wrap{padding:0 20px}header nav{display:none}.hero .device{display:none}.hero{padding:28px 0 56px;gap:40px}h1{font-size:40px}.lead{font-size:18px}section{padding:56px 0}h2{font-size:30px}.sub{font-size:17px}.tier b{font-size:12px}.tier span{font-size:15px}}
`;

/** Points the main button at the visitor's own system, read from the browser. */
const DETECT_SCRIPT = `
const button = document.getElementById('primary');
const ua = navigator.userAgent;
if (/Windows/i.test(ua)) { button.href = '/download/win'; button.querySelector('span').textContent = 'Download for Windows'; }
else if (/Linux/i.test(ua) && !/Android/i.test(ua)) {
  button.href = /aarch64|arm64/i.test(ua) ? '/download/linux-arm64' : '/download/linux-x64';
  button.querySelector('span').textContent = 'Download for Linux';
}
else if (!/Mac/i.test(ua)) { button.href = '#downloads'; button.querySelector('span').textContent = 'See all downloads'; }
`;

export async function homePage(): Promise<Response> {
  const release = await latestRelease();
  const version = release ? "Version " + release.version + " · " : "";
  const link = (target: DownloadTarget, title: string, detail: string) =>
    `<a class="dl" href="/download/${target}"><b>${title}</b><span>${detail}</span></a>`;
  const ladder = TIERS.map(([id, name, top]) =>
    `<div class="tier"><img src="${DOCS_URL}/tiers/${id}.png" alt="" loading="lazy"><b>${name}</b><span class="num">${top || "&nbsp;"}</span></div>`).join("");
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>League of Tokens: AI coding usage, cost and leaderboards</title>
<meta name="description" content="Tokens and cost for every AI you code with, in your menu bar: today, this week, this month and the last 30 days by model, with a worldwide leaderboard, private leagues and monthly tiers. For Mac, Windows and Linux.">
<meta property="og:title" content="League of Tokens"><meta property="og:description" content="See what your AI coding costs, and where you stand among everyone else.">
<meta property="og:image" content="${DOCS_URL}/site-usage.jpg">
<link rel="icon" href="${LOGO_URL}">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable.min.css">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&display=swap" rel="stylesheet">
<style>${HOME_STYLE}</style></head><body>
<div class="wrap">
<header><img src="${LOGO_URL}" alt="">League of Tokens<nav><a href="#usage">Usage</a><a href="#ranking">Ranking</a><a href="#tiers">Tiers</a><a href="#downloads">Downloads</a></nav></header>
<div class="hero"><div>
<span class="eyebrow">For Claude Code, Codex, OpenCode, Gemini CLI and Qwen Code</span>
<h1>See what your AI coding <em>really</em> costs</h1>
<p class="lead">League of Tokens sits in your menu bar and reads your coding agents' logs: tokens and cost for today, this week and this month, which models you lean on, and where you stand among everyone else.</p>
<a id="primary" class="primary" href="/download/mac-arm64"><span>Download for Mac</span></a>
<div class="meta">${version}Free · <a href="#downloads">Intel Mac, Windows, Linux and other downloads</a></div>
</div><div class="device"><img src="${DOCS_URL}/site-usage.jpg" alt="The Usage tab: today, this week and this month in cost and tokens"></div></div>
<section id="usage"><div class="split"><div class="device"><img src="${DOCS_URL}/site-chart.jpg" alt="The last 30 days as a bar a day split by AI, and the most used models" loading="lazy"></div><div>
<h2>Know <em>what you use</em></h2>
<p class="sub">Your usage, worked out on your own machine from the logs your agents already keep.</p>
<ul class="points">
<li><b>Cost and tokens</b><span>Today, this week and this month at a glance, priced per model.</span></li>
<li><b>The last 30 days</b><span>A bar a day, split by AI, so a heavy week stands out.</span></li>
<li><b>Your models</b><span>Which models you use most, and what share of your spend each one takes.</span></li>
</ul></div></div></section>
<section id="ranking"><div class="split"><div>
<h2>See <em>where you stand</em></h2>
<p class="sub">Sign in and your daily totals join the leaderboard. Only totals leave your machine: never prompts, code or file names.</p>
<ul class="points">
<li><b>Worldwide and by country</b><span>Rank by tokens, by day, week or month, and see every country on a world map.</span></li>
<li><b>Leagues with friends</b><span>Make a private league, send the invite link, and rank just each other.</span></li>
<li><b>Your choice</b><span>Stay off the public board, or hide your flag, whenever you like.</span></li>
</ul></div><div class="device"><img src="${DOCS_URL}/site-ranking.jpg" alt="The monthly ranking with tier emblems, tokens and cost" loading="lazy"></div></div></section>
<section id="tiers"><h2>From Iron to <em>Challenger</em></h2>
<p class="sub">Each month is a season, and your place on the worldwide board sets your tier: Gold is the top half, Challenger the top 1%. Seasons began in December 2026, and each one is saved for good on the 3rd of the next month.</p>
<div class="ladder">${ladder}</div></section>
<section id="downloads"><h2>Downloads</h2><div class="grid">
${link("mac-arm64", "Mac with Apple silicon", "M1 and newer · DMG")}
${link("mac-x64", "Mac with Intel", "DMG")}
${link("win", "Windows", "x64 and ARM in one installer")}
${link("win-x64", "Windows x64", "Smaller installer")}
${link("win-arm64", "Windows on ARM", "Smaller installer")}
${link("linux-x64", "Linux x64", "AppImage")}
${link("linux-arm64", "Linux ARM", "AppImage")}
${link("deb-x64", "Debian and Ubuntu x64", ".deb package")}
${link("deb-arm64", "Debian and Ubuntu ARM", ".deb package")}
</div>
<p class="note">The Mac apps are signed and notarized by Apple. The Windows installer is not code-signed yet, so Windows asks once before the first run: choose More info, then Run anyway.</p>
<p class="note">On Linux, make the AppImage executable (chmod +x) and run it. The tray icon needs a desktop with a system tray; on GNOME that is the AppIndicator extension, which Ubuntu includes.</p>
<p class="note">Already in an editor? Get League of Tokens for <a href="https://github.com/quddlr9015/ai-token-ranking">Orca</a> or <a href="https://github.com/quddlr9015/herdr-bellwether">Herdr</a>. All three share one account and one leaderboard.</p>
</section>
<footer><span>© 2026 Kohana</span><a href="/privacy">Privacy policy</a><a href="mailto:kohana.manage@gmail.com">kohana.manage@gmail.com</a><a href="${RELEASES_URL}">Release notes</a></footer>
</div><script>${DETECT_SCRIPT}</script></body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=600", "x-content-type-options": "nosniff" },
  });
}

export const privacyPage = () => page("League of Tokens privacy policy", `
<h1>Privacy policy</h1>
<p>League of Tokens (the macOS, Windows and Linux app, the Orca plugin, the Herdr mod and this server) collects only what the leaderboards need.</p>
<h2>What is collected</h2>
<ul>
<li>After you sign in, every 10 minutes: token counts per AI model and UTC day, a keyed hash of the ids of commits you authored (unless you turn commit sharing off), and a random id for each machine. Prompts, code, file names, repository names and paths are never sent.</li>
<li>The country Cloudflare reports for your latest upload, used only for per-country totals, unless you turn that off.</li>
<li>Your username, your picture (from GitHub or Google, or one you upload) and the settings you choose.</li>
<li>For GitHub sign-in: your GitHub account id, login and avatar. For Google sign-in: your Google account id, name and picture. Your email address is not stored. Sign-in tokens from GitHub and Google are used once to learn who signed in and then dropped.</li>
</ul>
<h2>What is public</h2>
<p>Unless you turn off <em>Show me on the leaderboard</em>, your username, picture and totals appear on public leaderboards. If you signed in with GitHub, your GitHub login appears there too, as a link to your GitHub profile. Your country's flag appears beside your name only if you turn on <em>Show my flag</em>. Country totals list a country only once at least 3 public accounts in it have usage.</p>
<p>If you join a league, its members see your username, picture and totals on the league's board, even with <em>Show me on the leaderboard</em> off. Leaving the league removes you from it.</p>
<h2>Keeping and deleting data</h2>
<p>Usage is kept for 400 days. <em>Delete my data</em> in the app, the plugin or the mod removes your account and everything uploaded for it. Data is not sold or shared with anyone, and it is not used for advertising.</p>
<h2>Contact</h2>
<p>kohana.manage@gmail.com</p>`);

/** Where an invite link lands: the code, and how to join with it from the app, the Orca plugin or the Herdr mod. */
export function joinPage(raw: string): Response {
  let code: string;
  try {
    code = parseInviteCode(raw);
  } catch {
    return page("League of Tokens invite", "<h1>This invite link is not valid</h1><p>Ask for the link again, or <a href=\"/\">get League of Tokens</a>.</p>");
  }
  const shown = code.slice(0, 4) + "-" + code.slice(4);
  return page(`Join a league on League of Tokens`, `
<p><img src="${MASCOT_URL}" alt="" width="72" height="72" style="border-radius:16px"></p>
<h1>You're invited to a league</h1>
<p>League of Tokens ranks AI coding token usage. A league is a private board for the people in it.</p>
<p style="font:700 34px/1.2 ui-monospace,Menlo,monospace;letter-spacing:3px;margin:24px 0">${shown}</p>
<ol>
<li><a href="/#downloads">Get League of Tokens</a> for Mac, Windows or Linux, or for <a href="https://github.com/quddlr9015/ai-token-ranking">Orca</a>, and sign in.</li>
<li>Open <b>Ranking</b>, choose <b>Leagues</b>, then <b>Join with a code</b>.</li>
<li>Enter the code above, or paste this page's link.</li>
</ol>`);
}
