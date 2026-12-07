/** The public pages: the download page (also the home page Google's sign-in screen links to), league invites and the privacy policy. */
import { parseInviteCode } from "./leagues";

const PAGE_STYLE = "body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:48px auto;padding:0 20px;color:#1b1b1e}h1{font-size:28px}h2{font-size:19px;margin-top:28px}a{color:#17794c}";

const APP_REPO = "quddlr9015/league-of-tokens";
const RELEASES_URL = `https://github.com/${APP_REPO}/releases/latest`;
/** The mascot, as the GitHub organization's picture. */
const MASCOT_URL = "https://avatars.githubusercontent.com/u/365894018?s=256";
const COVER_URL = `https://raw.githubusercontent.com/${APP_REPO}/main/docs/cover.png`;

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
body{margin:0;font:17px/1.55 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f1f22;background:#f4f7f6}
a{color:inherit}
.wrap{max-width:1040px;margin:0 auto;padding:0 24px}
header{display:flex;align-items:center;gap:10px;padding:22px 0;font-weight:650}
header img{width:30px;height:30px;border-radius:8px}
header nav{margin-left:auto;display:flex;gap:20px;font-weight:500;font-size:15px}
header nav a{text-decoration:none;color:#3c5357}
.hero{display:grid;grid-template-columns:1.05fr .95fr;gap:48px;align-items:center;padding:40px 0 56px}
.mascot{width:112px;height:112px;border-radius:26px;box-shadow:0 18px 40px rgb(6 64 70/.25)}
h1{font-family:"Bricolage Grotesque",Inter,system-ui,sans-serif;font-size:60px;line-height:1.02;letter-spacing:-.03em;margin:26px 0 16px}
.lead{font-size:20px;color:#3c5357;max-width:520px;margin:0 0 30px}
.primary{display:inline-flex;align-items:center;gap:10px;background:#0b5e63;color:#fff;text-decoration:none;font-weight:650;font-size:18px;padding:15px 26px;border-radius:14px;box-shadow:0 8px 20px rgb(11 94 99/.28)}
.primary:hover{background:#094d51}
.meta{margin-top:14px;font-size:14px;color:#5b7174}
.meta a{color:#0b5e63}
.shot{width:100%;border-radius:20px;box-shadow:0 30px 70px rgb(15 35 40/.16);border:1px solid rgb(15 35 40/.06);background:#fff}
section{padding:48px 0;border-top:1px solid #dfe7e6}
h2{font-family:"Bricolage Grotesque",Inter,system-ui,sans-serif;font-size:28px;letter-spacing:-.02em;margin:0 0 20px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.dl{display:block;text-decoration:none;background:#fff;border:1px solid #dfe7e6;border-radius:14px;padding:16px 18px}
.dl:hover{border-color:#0b5e63}
.dl b{display:block;font-size:16px}
.dl span{font-size:14px;color:#5b7174}
.note{font-size:14px;color:#5b7174;margin-top:16px;max-width:720px}
.note a{color:#0b5e63}
footer{padding:28px 0 48px;font-size:14px;color:#5b7174;display:flex;gap:18px;flex-wrap:wrap;border-top:1px solid #dfe7e6}
@media (max-width:820px){.hero{grid-template-columns:1fr}h1{font-size:46px}}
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
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>League of Tokens: AI coding token leaderboard for Mac, Windows and Linux</title>
<meta name="description" content="Token usage, cost and leaderboards for every AI you code with, by person and by country, in your menu bar.">
<link rel="icon" href="${MASCOT_URL}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700&family=Inter:wght@400;500;650&display=swap" rel="stylesheet">
<style>${HOME_STYLE}</style></head><body>
<div class="wrap">
<header><img src="${MASCOT_URL}" alt="">League of Tokens<nav><a href="#downloads">Downloads</a><a href="/privacy">Privacy</a><a href="https://github.com/${APP_REPO}">GitHub</a></nav></header>
<div class="hero"><div>
<img class="mascot" src="${MASCOT_URL}" alt="League of Tokens mascot">
<h1>Climb the league of AI coders</h1>
<p class="lead">Token usage, cost and leaderboards for every AI you code with, by person and by country. It sits in your menu bar and reads Claude Code, Codex, OpenCode, Gemini CLI and Qwen Code logs.</p>
<a id="primary" class="primary" href="/download/mac-arm64"><span>Download for Mac</span></a>
<div class="meta">${version}Free · <a href="#downloads">Intel Mac, Windows, Linux and other downloads</a></div>
</div><img class="shot" src="${COVER_URL}" alt="League of Tokens usage panel and country leaderboard"></div>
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
<p>Unless you turn off <em>Show me on the leaderboard</em>, your username, picture and totals appear on public leaderboards. Your country's flag appears beside your name only if you turn on <em>Show my flag</em>. Country totals list a country only once at least 3 public accounts in it have usage.</p>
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
