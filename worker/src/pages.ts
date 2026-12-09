/** The public pages: the download page (also the home page Google's sign-in screen links to), league invites and the privacy policy. */
import { parseInviteCode } from "./leagues";
import { DEFAULT_LOCALE, LANGUAGE_COOKIE, LANGUAGE_NAMES, SITE_LOCALES, SITE_ORIGIN, SOCIAL_LOCALES, localePath, siteText, type SiteLocale } from "./site-locales";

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
const PAGE_HEADERS = {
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

const HOME_STYLE = `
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
`;

/** Remembers an explicit language choice and leaves the same section open after switching. */
const HOME_SCRIPT = `
for (const link of document.querySelectorAll('[data-site-language]')) {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    document.cookie = '${LANGUAGE_COOKIE}=' + link.dataset.siteLanguage + '; Max-Age=31536000; Path=/; SameSite=Lax' +
      (location.protocol === 'https:' ? '; Secure' : '');
    if (location.hash) link.hash = location.hash;
  });
}

(async () => {
  const button = document.getElementById('primary');
  const ua = navigator.userAgent;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(ua) && navigator.maxTouchPoints > 1);
  if (isMobile) return;
  if (/Windows/i.test(ua)) {
    button.href = '/download/win-x64';
    button.textContent = button.dataset.windows;
    const data = navigator.userAgentData;
    if (!data || typeof data.getHighEntropyValues !== 'function') return;
    try {
      const { architecture } = await data.getHighEntropyValues(['architecture']);
      if (architecture === 'arm') button.href = '/download/win-arm64';
    } catch { /* The x64 installer runs on Windows on ARM too. */ }
  } else if (/Linux/i.test(ua)) {
    button.href = '#download-linux';
    button.textContent = button.dataset.linux;
  } else if (/Mac/i.test(ua)) {
    button.href = '#download-mac';
    button.textContent = button.dataset.mac;
    const data = navigator.userAgentData;
    if (!data || typeof data.getHighEntropyValues !== 'function') return;
    try {
      const { architecture } = await data.getHighEntropyValues(['architecture']);
      if (architecture === 'arm') button.href = '/download/mac-arm64';
      if (architecture === 'x86') button.href = '/download/mac-x64';
    } catch { /* Keep both Mac installers available when the browser hides the CPU. */ }
  }
})();
`;

const htmlText = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]!);

const canonicalOf = (locale: SiteLocale) => SITE_ORIGIN + localePath(locale);

export function robotsPage(): Response {
  return new Response(`User-agent: *\nAllow: /\nDisallow: /v1/\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

export function sitemapPage(): Response {
  const paths = [...SITE_LOCALES.map(localePath), "/privacy"];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) =>
    `  <url><loc>${SITE_ORIGIN}${path}</loc></url>`).join("\n")}\n</urlset>\n`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

export async function homePage(locale: SiteLocale, negotiated = false): Promise<Response> {
  const release = await latestRelease().catch(() => null);
  const t = (key: Parameters<typeof siteText>[1]) => htmlText(siteText(locale, key));
  const version = release ? `${t("version")} ${htmlText(release.version)} · ` : "";
  const canonical = canonicalOf(locale);
  // Pictures of the app in the page's own language.
  const picture = (name: string) => `${DOCS_URL}/site-${name}-${locale.toLowerCase()}.jpg`;
  const image = picture("usage");
  const alternatives = SITE_LOCALES.map((other) => `<link rel="alternate" hreflang="${other}" href="${canonicalOf(other)}">`).join("\n");
  const socialAlternatives = SITE_LOCALES.filter((other) => other !== locale).map((other) =>
    `<meta property="og:locale:alternate" content="${SOCIAL_LOCALES[other]}">`).join("\n");
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": SITE_ORIGIN + "/#website", url: SITE_ORIGIN + "/", name: "League of Tokens", inLanguage: SITE_LOCALES },
      {
        "@type": "SoftwareApplication", "@id": SITE_ORIGIN + "/#app", name: "League of Tokens", url: canonical,
        inLanguage: locale, description: siteText(locale, "description"), operatingSystem: ["macOS", "Windows", "Linux"],
        applicationCategory: "UtilitiesApplication", screenshot: image, downloadUrl: canonical + "#downloads",
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        ...(release ? { softwareVersion: release.version } : {}),
      },
    ],
  }).replace(/</g, "\\u003c");
  const languageLinks = SITE_LOCALES.map((other) =>
    `<a href="${localePath(other)}" lang="${other}" hreflang="${other}" data-site-language="${other}"${other === locale ? ' aria-current="page"' : ""}>${LANGUAGE_NAMES[other]}</a>`).join("");
  const link = (target: DownloadTarget, title: string, detail: string, id = "") =>
    `<a class="dl"${id ? ` id="${id}"` : ""} href="/download/${target}"><b>${title}</b><span>${detail}</span></a>`;
  const ladder = TIERS.map(([id, name, top]) =>
    `<div class="tier"><img src="${DOCS_URL}/tiers/${id}.png" alt="" width="104" height="104" loading="lazy"><b lang="en">${name}</b><span class="num">${top || "&nbsp;"}</span></div>`).join("");
  const point = (title: Parameters<typeof siteText>[1], description: Parameters<typeof siteText>[1]) =>
    `<li><b>${t(title)}</b><span>${t(description)}</span></li>`;
  const integrations = t("integrations").replace("{herdr}", '<a href="https://github.com/quddlr9015/herdr-bellwether">Herdr</a>');

  return new Response(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t("title")}</title>
<meta name="description" content="${t("description")}">
<meta name="google-site-verification" content="9kuoI-UR_qHJFxgs3z060Q7wNyVr6sLLbtJ1JnXkGLs">
<link rel="canonical" href="${canonical}">
${alternatives}
<link rel="alternate" hreflang="x-default" href="${canonicalOf(DEFAULT_LOCALE)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="League of Tokens">
<meta property="og:url" content="${canonical}"><meta property="og:locale" content="${SOCIAL_LOCALES[locale]}">
${socialAlternatives}
<meta property="og:title" content="${t("title")}"><meta property="og:description" content="${t("description")}">
<meta property="og:image" content="${image}"><meta property="og:image:width" content="800"><meta property="og:image:height" content="1280">
<meta property="og:image:alt" content="${t("heroAlt")}">
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${t("title")}">
<meta name="twitter:description" content="${t("description")}"><meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${t("heroAlt")}">
<script type="application/ld+json">${structuredData}</script>
<link rel="icon" href="${LOGO_URL}">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&display=swap" rel="stylesheet">
<style>${HOME_STYLE}</style></head><body>
<div class="wrap">
<header><a class="brand" href="${localePath(locale)}"><img src="${LOGO_URL}" alt="" width="34" height="34">League of Tokens</a>
<nav aria-label="${t("nav")}"><a href="#usage">${t("usage")}</a><a href="#ranking">${t("ranking")}</a><a href="#tiers">${t("tiers")}</a><a href="#downloads">${t("downloads")}</a></nav>
<details class="language-picker"><summary aria-label="${t("language")} · ${LANGUAGE_NAMES[locale]}"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c4 4 4 14 0 18-4-4-4-14 0-18Z"/></svg><span lang="${locale}">${LANGUAGE_NAMES[locale]}</span></summary><div class="language-menu">${languageLinks}</div></details>
</header>
<main>
<div class="hero"><div>
<span class="eyebrow">${t("supported")}</span>
<h1>${t("heading")} <em>${t("emphasis")}</em></h1>
<p class="lead">${t("lead")}</p>
<a id="primary" class="primary" href="#downloads" data-mac="${t("mac")}" data-windows="${t("windows")}" data-linux="${t("linux")}">${t("other")}</a>
<div class="meta">${version}${t("free")} · <a href="#downloads">${t("other")}</a></div>
</div><div class="device"><img src="${image}" alt="${t("heroAlt")}" width="800" height="1640" fetchpriority="high"></div></div>
<section id="usage"><div class="split"><div class="device"><img src="${picture("chart")}" alt="${t("chartAlt")}" width="800" height="1640" loading="lazy"></div><div>
<h2>${t("usageTitle")}</h2>
<p class="sub">${t("usageSub")}</p>
<ul class="points">${point("cost", "costText")}${point("month", "monthText")}${point("models", "modelsText")}</ul>
</div></div></section>
<section id="ranking"><div class="split"><div>
<h2>${t("rankTitle")}</h2>
<p class="sub">${t("rankSub")}</p>
<ul class="points">${point("world", "worldText")}${point("private", "privateText")}${point("choice", "choiceText")}</ul>
</div><div class="device"><img src="${picture("ranking")}" alt="${t("rankAlt")}" width="800" height="1640" loading="lazy"></div></div></section>
<section id="tiers"><h2>${t("tiersTitle")}</h2><p class="sub">${t("tiersSub")}</p>
<div class="ladder">${ladder}</div></section>
<section id="downloads"><h2>${t("downloads")}</h2><div class="grid">
${link("mac-arm64", t("macArm"), t("m1"), "download-mac")}
${link("mac-x64", t("macIntel"), "DMG")}
${link("win-x64", "Windows x64", t("installer"))}
${link("win-arm64", "Windows ARM", t("installer"))}
${link("linux-x64", "Linux x64", "AppImage", "download-linux")}
${link("linux-arm64", "Linux ARM", "AppImage")}
${link("deb-x64", "Debian / Ubuntu x64", ".deb")}
${link("deb-arm64", "Debian / Ubuntu ARM", ".deb")}
</div>
<p class="note">${t("macWinNote")}</p><p class="note">${t("linuxNote")}</p><p class="note">${integrations}</p>
</section>
</main>
<footer><span>© 2026 Kohana</span><a href="/privacy">${t("privacy")}</a><a href="mailto:kohana.manage@gmail.com">kohana.manage@gmail.com</a><a href="${RELEASES_URL}">${t("release")}</a></footer>
</div><script>${HOME_SCRIPT}</script></body></html>`, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-language": locale,
      "cache-control": negotiated ? "private, no-store" : "public, max-age=600",
      ...PAGE_HEADERS,
      ...(negotiated ? { vary: "Accept-Language, Cookie" } : {}),
    },
  });
}

export const privacyPage = () => page("League of Tokens privacy policy", `
<h1>Privacy policy</h1>
<p>League of Tokens (the macOS, Windows and Linux app, the Herdr mod, the discontinued Orca plugin and this server) collects only what the leaderboards need.</p>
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
    return page("League of Tokens invite", "<h1>This invite link is not valid</h1><p>Ask for the link again, or <a href=\"/\">get League of Tokens</a>.</p>", undefined, true);
  }
  const shown = code.slice(0, 4) + "-" + code.slice(4);
  return page(`Join a league on League of Tokens`, `
<p><img src="${MASCOT_URL}" alt="" width="72" height="72" style="border-radius:16px"></p>
<h1>You're invited to a league</h1>
<p>League of Tokens ranks AI coding token usage. A league is a private board for the people in it.</p>
<p style="font:700 34px/1.2 ui-monospace,Menlo,monospace;letter-spacing:3px;margin:24px 0">${shown}</p>
<ol>
<li><a href="/#downloads">Get League of Tokens</a> for Mac, Windows or Linux, and sign in.</li>
<li>Open <b>Ranking</b>, choose <b>Leagues</b>, then <b>Join with a code</b>.</li>
<li>Enter the code above, or paste this page's link.</li>
</ol>`, undefined, true);
}
