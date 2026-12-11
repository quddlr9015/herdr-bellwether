/** The other public pages and what the website shares: download links, league invites, the privacy policy, robots and the sitemap. */
import { parseInviteCode } from "./leagues";
import { SITE_LOCALES, SITE_ORIGIN, SITE_PAGES, sitePath } from "./site-locales";

const PAGE_STYLE = "body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:48px auto;padding:0 20px;color:#1b1b1e}h1{font-size:28px}h2{font-size:19px;margin-top:28px}a{color:#17794c}";

const APP_REPO = "quddlr9015/league-of-tokens";
export const RELEASES_URL = `https://github.com/${APP_REPO}/releases/latest`;
/** The mascot, as the GitHub organization's picture; the invite page still shows it. */
const MASCOT_URL = "https://avatars.githubusercontent.com/u/365894018?s=256";
/** The website's pictures: the app's logo and screens, served from the desktop app's repository. */
export const DOCS_URL = `https://raw.githubusercontent.com/${APP_REPO}/main/docs`;
/** The Token Monster logo, served by this server (src/assets/logo.png at /logo.png). */
export const LOGO_URL = `${SITE_ORIGIN}/logo.png`;

/** What each download link names, as the end of the release file's name. */
export const DOWNLOADS = {
  "mac-arm64": "-mac-arm64.dmg",
  "mac-x64": "-mac-x64.dmg",
  // Links made when one installer held both x64 and ARM; the app has one installer per processor since 1.7.0.
  win: "-win-x64.exe",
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

/** What every HTML page sends: no framing by other sites (clickjacking), HTTPS only, and no type sniffing. */
export const PAGE_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "content-security-policy": "frame-ancestors 'none'",
  "strict-transport-security": "max-age=31536000",
  "referrer-policy": "strict-origin-when-cross-origin",
};

const page = (title: string, body: string, canonical?: string, noindex = false) =>
  new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>${canonical ? `<link rel="canonical" href="${canonical}">` : ""}<style>${PAGE_STYLE}</style></head><body>${body}</body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600", ...PAGE_HEADERS, ...(noindex ? { "x-robots-tag": "noindex" } : {}) },
  });

export const htmlText = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]!);


export function robotsPage(): Response {
  return new Response(`User-agent: *\nAllow: /\nDisallow: /v1/\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

export function sitemapPage(): Response {
  const paths = [...SITE_LOCALES.flatMap((locale) => (["home", ...SITE_PAGES] as const).map((page) => sitePath(locale, page))), "/privacy"];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) =>
    `  <url><loc>${SITE_ORIGIN}${path}</loc></url>`).join("\n")}\n</urlset>\n`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

export const privacyPage = () => page("Token Monster privacy policy", `
<h1>Privacy policy</h1>
<p>Token Monster (the macOS, Windows and Linux app, the Herdr mod, the discontinued Orca plugin and this server) collects only what the leaderboards need.</p>
<h2>What is collected</h2>
<ul>
<li>After you sign in, every 10 minutes: token counts per AI model and UTC day, a keyed hash of the ids of commits you authored (unless you turn commit sharing off), and a random id for each machine. Prompts, code, file names, repository names and paths are never sent.</li>
<li>The country Cloudflare reports for your latest upload, used only for per-country totals, unless you turn that off.</li>
<li>Your username, your picture (from GitHub or Google, or one you upload) and the settings you choose.</li>
<li>For GitHub sign-in: your GitHub account id, login and avatar. For Google sign-in: your Google account id, name and picture. Your email address is not stored. Sign-in tokens from GitHub and Google are used once to learn who signed in and then dropped.</li>
</ul>
<p>The website keeps your chosen display language in a first-party preference cookie for up to one year.</p>
<h2>What is public</h2>
<p>Unless you turn off <em>Show me on the leaderboard</em>, your username, picture and totals appear on public leaderboards. If you signed in with GitHub, your GitHub login appears there too, as a link to your GitHub profile. Your country's flag appears beside your name only if you turn on <em>Show my flag</em>. Country totals list a country only once at least 3 public accounts in it have usage.</p>
<p>If you join a league, its members see your username, picture and totals on the league's board, even with <em>Show me on the leaderboard</em> off. Leaving the league removes you from it.</p>
<h2>Keeping and deleting data</h2>
<p>Usage is kept for 400 days. <em>Delete my data</em> in the app, the plugin or the mod removes your account and everything uploaded for it. Data is not sold or shared with anyone, and it is not used for advertising.</p>
<h2>Contact</h2>
<p>kohana.manage@gmail.com</p>`, SITE_ORIGIN + "/privacy");

/** Where an invite link lands: the code, and how to join with it from the app or the Herdr mod. */
export function joinPage(raw: string): Response {
  let code: string;
  try {
    code = parseInviteCode(raw);
  } catch {
    return page("Token Monster invite", "<h1>This invite link is not valid</h1><p>Ask for the link again, or <a href=\"/\">get Token Monster</a>.</p>", undefined, true);
  }
  const shown = code.slice(0, 4) + "-" + code.slice(4);
  return page(`Join a league on Token Monster`, `
<p><img src="${MASCOT_URL}" alt="" width="72" height="72" style="border-radius:16px"></p>
<h1>You're invited to a league</h1>
<p>Token Monster ranks AI coding token usage. A league is a private board for the people in it.</p>
<p style="font:700 34px/1.2 ui-monospace,Menlo,monospace;letter-spacing:3px;margin:24px 0">${shown}</p>
<ol>
<li><a href="/download">Get Token Monster</a> for Mac, Windows or Linux, and sign in.</li>
<li>Open <b>Ranking</b>, choose <b>Leagues</b>, then <b>Join with a code</b>.</li>
<li>Enter the code above, or paste this page's link.</li>
</ol>`, undefined, true);
}
