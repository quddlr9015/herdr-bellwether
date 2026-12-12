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
- **Cost** uses the price table from [ai-token-monitor](https://github.com/soulduse/ai-token-monitor): list API prices per model, including cache and long-context tiers. The mod and the server share one implementation ([pricing.js](mods/bellwether/lib/pricing.js)), and the mod downloads the server's table, so the numbers you see match the leaderboard. Subscription plans are not reflected.
- **Commits** are non-merge commits on any branch whose author email matches `git config user.email` of that repository.
- Days are UTC days so everyone shares the same boundaries.

The scanner (`mods/bellwether/helpers`) records each request once in a local ledger under `~/.local/state/herdr-token-rank` and only re-reads log files that grew. A first scan of a large history runs in several 7-minute steps; later scans take seconds.

## Server

The ranking server (`https://herdr-rank-api.kohanacloud.com`) and the website ([tokenmonster.app](https://tokenmonster.app)) are kept in a separate, private repository. Everything the mod sends to the server is listed under [What is sent](#what-is-sent), and the code that sends it is in this repository: [lib/api.js](mods/bellwether/lib/api.js) and [main.js](mods/bellwether/main.js).

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).



