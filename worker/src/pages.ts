/** The public home and privacy pages, linked from Google's sign-in screen. */
const PAGE_STYLE = "body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:48px auto;padding:0 20px;color:#1b1b1e}h1{font-size:28px}h2{font-size:19px;margin-top:28px}a{color:#17794c}";

const page = (title: string, body: string) =>
  new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${PAGE_STYLE}</style></head><body>${body}</body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" },
  });

export const homePage = () => page("League of Tokens", `
<h1>League of Tokens</h1>
<p>Token usage, estimated cost and leaderboards for every AI you code with, by person and by country. This server ranks the totals uploaded by
<a href="https://github.com/quddlr9015/league-of-tokens">League of Tokens for macOS and Windows</a>, the
<a href="https://github.com/quddlr9015/ai-token-ranking">League of Tokens plugin for Orca</a> and the
<a href="https://github.com/quddlr9015/herdr-bellwether">League of Tokens mod for Herdr</a>.</p>
<p><a href="/privacy">Privacy policy</a></p>`);

export const privacyPage = () => page("League of Tokens privacy policy", `
<h1>Privacy policy</h1>
<p>League of Tokens (the macOS and Windows app, the Orca plugin, the Herdr mod and this server) collects only what the leaderboards need.</p>
<h2>What is collected</h2>
<ul>
<li>After you sign in, every 10 minutes: token counts per AI model and UTC day, a keyed hash of the ids of commits you authored (unless you turn commit sharing off), and a random id for each machine. Prompts, code, file names, repository names and paths are never sent.</li>
<li>The country Cloudflare reports for your latest upload, used only for per-country totals, unless you turn that off.</li>
<li>Your username, your picture (from GitHub or Google, or one you upload) and the settings you choose.</li>
<li>For GitHub sign-in: your GitHub account id, login and avatar. For Google sign-in: your Google account id, name and picture. Your email address is not stored. Sign-in tokens from GitHub and Google are used once to learn who signed in and then dropped.</li>
</ul>
<h2>What is public</h2>
<p>Unless you turn off <em>Show me on the leaderboard</em>, your username, picture and totals appear on public leaderboards. Your country's flag appears beside your name only if you turn on <em>Show my flag</em>. Country totals list a country only once at least 3 public accounts in it have usage.</p>
<h2>Keeping and deleting data</h2>
<p>Usage is kept for 400 days. <em>Delete my data</em> in the app, the plugin or the mod removes your account and everything uploaded for it. Data is not sold or shared with anyone, and it is not used for advertising.</p>
<h2>Contact</h2>
<p>kohana.manage@gmail.com</p>`);
