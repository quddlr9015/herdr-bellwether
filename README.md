# League of Tokens for Herdr

Formerly Bellwether. League of Tokens is one ranking across [the macOS and Windows app](https://github.com/quddlr9015/league-of-tokens), [the Orca plugin](https://github.com/quddlr9015/ai-token-ranking) and this Herdr mod, with one account. The mod keeps its id `bellwether`, its folder and this repository, so layouts, keys and updates keep working.

Track your **Claude Code and Codex token usage and cost** in [Herdr](https://herdr.dev)'s status bar, next to your plan limits, and see where you rank among other Herdr users: daily, weekly and monthly leaderboards for all models, Claude or Codex.

![League of Tokens: usage, the leaderboard for all models and for Codex, and settings](demo.gif)

**Install with your agent.** In Herdr, ask your agent:

> Add herdr.dev/mods/quddlr9015/herdr-bellwether

It reads [RECIPE.md](RECIPE.md) and the files, tells you what the mod runs and reaches, and copies it in. Or install it by hand (below). Your usage stays on your machine until you sign in to rank.

Everything is in one block with one panel, opened by a click. The left part of the block is [herdr-usage-limits](https://github.com/nozikov/herdr-usage-limits), bundled with the same look: each provider's icon with its 5-hour, weekly and per-model limits as bars with a pace mark and a percentage. The right part is League of Tokens: today's estimated cost and tokens, a seven-day sparkline and your rank.

League of Tokens reads the session logs Claude Code and Codex already write on your machine, prices every request per model, counts the commits you made in the repositories your agents worked in, and puts it all in a panel with four tabs (a click on the block opens it; a click outside or Escape closes it):

- **Overview**: the plan limits panel from usage-limits (this session's context, every limit with its pace and time to reset, its refresh and settings), then today's and this week's cost and your weekly rank, and your activity as GitHub-style green squares for the last 12 weeks, a month or a calendar year (page back with ‹ ›), with the range's total, best day, daily average and your current and longest streaks.
- **Usage**: today, this week and this month; the last 30 days split by Claude and Codex; your top models; all-time totals. Works without signing in, and nothing leaves your machine until you do.
- **Ranking**: daily, weekly and monthly leaderboards for all models, Claude or Codex, ranked by tokens (each row also shows the estimated cost) or, across all models, by commits, with medals, rank changes against the previous period, past periods, and a profile for every listed user.
- **Settings**: GitHub sign-in, whether you are listed, whether commit counts are shared, whether you count toward your country's total, a weekly summary to paste anywhere, deleting your data, updates, a bug report, and the interface language: System (follows your Mac), English, 한국어, 日本語, 简体中文, 繁體中文, Español, Français or Deutsch.


## Install by hand

1. Copy `mods/bellwether` into `~/.config/herdr-app/mods/`.
2. Put it in a layout. In the default layout's status row, add a block next to the existing ones:

   ```json
   { "id": "bellwether", "type": "block", "size": { "weight": 3.4 }, "min": 330, "content": { "mod": "bellwether" } }
   ```

   It already shows plan limits, so remove a separate `usage-limits` block if you have one. Limit display choices made there carry over until you change them in League of Tokens.

3. Run `herdr-app check ~/.config/herdr-app/mods/bellwether`.

The status bar shows today's cost and tokens and a seven-day sparkline as soon as the first scan finishes. Click it, open **Ranking** and choose **Sign in with GitHub** to join.

Optional keys (`keys.json`): `"bellwether:open"` (the same panel in a tab), `"bellwether:refresh"`, `"bellwether:sign-in"`, `"bellwether:sign-out"`, `"bellwether:check-update"`, `"bellwether:update"`. The same commands run from a shell with `herdr-app do bellwether.open`.

Requirements: macOS or Linux, `git`, `curl`, `sh` and `awk`. [ripgrep](https://github.com/BurntSushi/ripgrep) is used when it is installed and makes the first scan of a large history much faster. Plan limits come from the installed `claude` and `codex` CLIs, as described in [herdr-usage-limits](https://github.com/nozikov/herdr-usage-limits#readme).

## Reporting a problem

Settings → **Report a problem** opens a new GitHub issue with the versions (League of Tokens, Herdr, OS), the last scan result and the pricing table version filled in; nothing is sent until you submit it, and it never includes your login, numbers or file paths. A profile's **Report** button opens an account report for that login. The version lives in `mods/bellwether/lib/version.js`; releases are tagged `v<version>`.

## Updating

Once a day the mod asks GitHub for the latest release (one unauthenticated request). When a newer one is out it says so once, puts a dot on the logo, and offers **Update** at the top of Overview and in Settings: `helpers/update.sh` downloads that tag's source archive, checks it carries that version, keeps a copy of the current folder in `~/.local/state/herdr-token-rank/backups` (the last three) and copies the new mod in, and Herdr reloads it. To release: bump `VERSION`, commit, tag `v<version>`, push the tag and publish a GitHub release for it.

## What is sent

Nothing leaves your machine until you sign in, apart from downloading the price table and public leaderboards. After you sign in, every 10 minutes the mod uploads, per UTC day:

- model ids with token counts (input, cache reads, cache writes, output), grouped by prompt size so long-context prices apply;
- the first 16 hex characters of each commit id you authored in the last 40 days, unless you turn commit sharing off (the server stores only a keyed hash of them, so a commit seen on two machines counts once);
- a random id for the machine, so two machines add up instead of overwriting each other.

Prompts, code, file names, repository names and paths are never sent. The server also records the country Cloudflare reports for your latest upload; it is used only in per-country totals, which list a country once at least 3 public accounts in it have usage in the period, and never shown for one account unless you turn on **Show my flag**, which puts your country's flag beside your login on the leaderboard (off by default). The leaderboard and your profile show your username (your GitHub login unless you pick another), picture and totals; turn **Show me on the leaderboard** off to keep them private (an open profile can stay cached for up to a minute). GitHub sign-in asks for no permissions (public profile only). Google sign-in asks for your basic profile; the server keeps your Google account id, name and picture, never your email, and drops the Google token right after sign-in. The server never stores the GitHub token. **Delete my data** removes your account and everything uploaded for it.

## How it counts

- **Claude Code**: `~/.claude/projects/**/*.jsonl` (or `$CLAUDE_CONFIG_DIR`). One request per message id and request id; a streamed request written twice counts once.
- **Codex**: `~/.codex/sessions` and `archived_sessions` (or `$CODEX_HOME`). One request per `token_count` event. Resumed sessions and subagents replay their parent's events in a new file; those replays are recognised by session, model, request usage and running total, and count once.
- **Cost** uses [pricing.json](worker/src/pricing.json) from [ai-token-monitor](https://github.com/soulduse/ai-token-monitor): list API prices per model, including cache and long-context tiers. The mod and the server share one implementation ([pricing.js](mods/bellwether/lib/pricing.js)), and the mod downloads the server's table, so the numbers you see match the leaderboard. Subscription plans are not reflected.
- **Commits** are non-merge commits on any branch whose author email matches `git config user.email` of that repository.
- Days are UTC days so everyone shares the same boundaries.

The scanner (`mods/bellwether/helpers`) records each request once in a local ledger under `~/.local/state/herdr-token-rank` and only re-reads log files that grew. A first scan of a large history runs in several 7-minute steps; later scans take seconds.

## Server

`worker/` is a Cloudflare Worker with a D1 database, deployed at `https://herdr-rank-api.kohanacloud.com`. The same Worker serves the download page at `https://leagueoftokens.kohanacloud.com`.

| Endpoint | Purpose |
|---|---|
| `GET /`, `GET /privacy` | The download page and privacy policy, linked from Google's sign-in screen. The download page reads the desktop app's latest GitHub release, cached for 10 minutes |
| `GET /download/:target` | Redirects to that installer in the desktop app's latest GitHub release. `target` is mac-arm64, mac-x64, win, win-x64, win-arm64, linux-x64, linux-arm64 (AppImage), deb-x64 or deb-arm64 |
| `GET /v1/leaderboard?period=day\|week\|month&metric=cost\|tokens\|commits[&date=YYYY-MM-DD][&country=KR]` | Top 100 with each entry's rank in the previous period, cached at the edge for 60 s. `country` narrows the board to that country's people who show their flag, and `countries` lists every country with such people on the board |
| `GET /v1/countries?period=day\|week\|month[&date=YYYY-MM-DD]` | Usage summed per country over its public members with the Claude/Codex split; countries with fewer than 3 members are left out. Cached for 60 s |
| `GET /v1/users/:login` | A listed user's last 30 days and week and month totals, cached for 60 s |
| `GET /v1/leagues` | The leagues you are in, with each one's invite code, member count and whether you made it |
| `POST /v1/leagues` `{"name"}` | Makes a league with you as its owner and first member |
| `POST /v1/leagues/join` `{"code"}` | Joins the league with that invite code (or invite link); at most 100 people per league and 20 leagues per account |
| `DELETE /v1/leagues/:id` | Leaves the league; when its owner leaves, the league is deleted |
| `PATCH /v1/leagues/:id` `{"name"}` | Renames the league; only its owner can |
| `GET /v1/leagues/:id/board?period=&metric=[&date=][&family=]` | The league's board for its members only, including members hidden from public boards, with your place as `mine` |
| `GET /join/:code` | The page an invite link opens: the code and how to join |
| `GET /v1/pricing` | The price table the server ranks with, cached for an hour |
| `GET /v1/me?period=&metric=[&date=][&country=]` | Your totals, rank, settings, `login_source` and the sign-ins (`identities`) that open your account; with `country`, your rank on that country's board, null unless you show your flag there |
| `PATCH /v1/me` | `{ "login": string, "listed": bool, "share_commits": bool, "share_country": bool, "show_flag": bool, "avatar": "github"\|"custom"\|"initials" }`; `login` is 2 to 39 letters of any language, digits or hyphens (stored in NFC form) and unique regardless of case (409 `login_taken`), turning `share_country` off also forgets the stored country, `show_flag` adds `country` to your leaderboard entries, and `avatar` picks the picture shown as `avatar_url` (`github` is the sign-in picture, GitHub's or else Google's; `custom` needs an uploaded picture, `initials` shows none) |
| `PUT /v1/me/avatar`, `DELETE /v1/me/avatar` | Upload `{ "image": "data:image/png\|jpeg\|webp;base64,…" }` (at most 64 KB) and show it, or remove it and go back to the GitHub avatar |
| `GET /v1/avatars/:id?v=` | An uploaded picture; the URL changes with each upload, so it is cached for good |
| `POST /v1/usage` | Upload day totals |
| `POST /v1/auth/device`, `POST /v1/auth/token` | Device-flow sign-in with `{ "provider": "github"\|"google" }` (no body means GitHub). A new Google account, or a GitHub one whose login is taken, gets a made-up login (`login_source: "generated"`). With `"link": true` and your session, the approved sign-in is added to your account instead: `linked`, or `in_use` with the other account's `login` and a `merge_token` |
| `POST /v1/me/merge` | `{ "merge_token" }` from a link: moves that account's usage, sign-ins and sessions into yours and deletes it. Where both uploaded the same machine's day, the newer upload wins; your login and settings stay |
| `DELETE /v1/me/identities/:provider/:subject` | Removes a sign-in from your account; the last one cannot go |
| `POST /v1/auth/logout`, `DELETE /v1/me` | End the session, delete the account |

Every upload replaces that machine's day totals and recomputes the user's day, week and month totals in one transaction, so a leaderboard read touches only the rows it returns. Uploads are validated (40-day window, integer counts, size limits) and rate limited per user; every endpoint is rate limited per IP.

### Operate

```sh
cd worker
npm install
npm test && npm run typecheck
npm run migrate:remote     # after adding a migration
npm run deploy
```

- Secret: `COMMIT_MARK_KEY` (`openssl rand -hex 32 | npx wrangler secret put COMMIT_MARK_KEY`). Optional `GITHUB_CLIENT_SECRET` lets the server revoke each GitHub token right after sign-in. Google sign-in is offered once `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (a Google OAuth client of the "TVs and Limited Input devices" type) are set as secrets; `/v1/health` lists the sign-ins in `sign_in`. The live deployment uses the Google Cloud project `ai-token-ranking-2611` (kohana.manage@gmail.com), published to production with only the openid, email and profile scopes.
- Prices: replace `worker/src/pricing.json` with a newer copy from ai-token-monitor, run the tests, deploy. Mods pick up the new table within a day; days already stored on the server keep their cost until a machine uploads them again.
- Hide an account from public boards: `npx wrangler d1 execute herdr-token-rank --remote --command "UPDATE users SET hidden = 1 WHERE login = 'name'"`.
- A daily cron removes expired sessions and data older than 400 days.

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).



