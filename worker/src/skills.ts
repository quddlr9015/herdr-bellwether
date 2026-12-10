import { DAY_MS, dayStartMs, utcDay } from "./dates";
import type { Env } from "./env";

/**
 * The skills page's data: public GitHub repositories of agent skills, each day.
 *
 * Found three ways: GitHub topics (the most starred, and the ones made in the last 30 days), curated "awesome" lists
 * of skills (which also find repositories without the topics), and a text search for new ones. Every known repository's
 * stars are refreshed in batches of 100, the longest unrefreshed first, and stored once a day, so the page can show
 * gains over a week or a month. GitHub no longer lists when each star was given, so the history starts the day this runs.
 */

/** Topics that mark a repository of skills. */
export const SKILL_TOPICS = ["agent-skills", "claude-skills", "claude-code-skills", "codex-skills"] as const;
/** Curated lists of skills, by their repository; their READMEs link to skills that may have no topic. */
export const CURATED_LISTS = ["VoltAgent/awesome-agent-skills", "ComposioHQ/awesome-claude-skills", "travisvn/awesome-claude-skills"] as const;
/** New repositories are the ones made in this many days. */
export const NEW_DAYS = 45;
/**
 * A run asks GitHub at most this many times; with Hacker News and Reddit for a few new repositories it stays under the
 * 50 outgoing requests a Worker may make in one run on the free plan.
 */
const BUDGET = 34;
/** New repositories asked about on Hacker News and Reddit each run. */
const SOCIAL_CHECKS = 6;
/** Repositories per GraphQL request; 100 with their topics and owners takes GitHub about 10 seconds and can time out. */
const PAGE = 50;

/** Categories, each with the topic words that put a repository in it; the first that matches wins. */
export const CATEGORIES: [string, RegExp][] = [
  ["collection", /^(awesome|awesome-list|collection|curated-list|skill-list|skills-collection)$/],
  ["design", /design|frontend|^ui$|^ux$|figma|css|tailwind|anti-slop|slop|diagram|visuali[sz]|slides|presentation/],
  ["marketing", /marketing|seo|growth|sales|copywriting|social-media|content-creation|ads|newsletter/],
  ["security", /security|bug-?bounty|pentest|vulnerab|ctf|malware|red-team/],
  ["science", /science|research|bioinformatics|chem|biology|math|academic|paper|scientific/],
  ["data", /data|analytics|sql|finance|trading|spreadsheet|excel/],
  ["media", /video|image|audio|music|animation|3d|photo|podcast/],
  ["productivity", /productivity|obsidian|notes|notion|career|job|writing|docs|document|pdf|office|email|calendar/],
  ["agents", /orchestration|multi-agent|memory|workflow|automation|agentic|subagent|harness|mcp/],
  ["dev", /code|coding|developer|devtools|testing|test|git|devops|debug|refactor|architecture|cli|typescript|python|rust|go|react|android|ios/],
];

/** A repository's category from its topics and name, or "other". */
export function categoryOf(topics: string[], name: string): string {
  const words = [...topics, ...name.toLowerCase().split(/[^a-z0-9]+/)].filter((word) => !SKILL_TOPICS.includes(word as never) && !/^(claude|codex|cursor|ai|skills?|agents?|llm|anthropic|openai|claude-code|ai-agents?|gemini|antigravity)$/.test(word));
  for (const [category, pattern] of CATEGORIES) if (words.some((word) => pattern.test(word))) return category;
  return "other";
}

/** "owner/name" of every GitHub repository a Markdown text links to, without duplicates. */
export function linkedRepos(markdown: string): string[] {
  const found = new Set<string>();
  for (const [, owner, name] of markdown.matchAll(/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})/g)) {
    const repo = (owner + "/" + (name ?? "").replace(/\.git$/, "").replace(/[.]+$/, "")).toLowerCase();
    if (!/^(orgs|topics|features|sponsors|marketplace|settings|apps|login)\//.test(repo)) found.add(repo);
  }
  return [...found];
}

/**
 * Stars that look bought: many stars, almost no forks or followers. Real projects people use get forked; repositories
 * starred by farms rarely are. Such repositories stay listed but are left out of the rising and new lists.
 */
export function looksInflated(repo: { stars: number; forks: number }): boolean {
  return repo.stars >= 3000 && repo.forks * 400 < repo.stars;
}

/**
 * Whether a repository is about skills: it has a skill topic, says "skill" in its name or description, or a curated
 * list of skills links to it. Text searches find other things too (a battery monitor whose README mentions SKILL.md).
 */
export function isSkillRepo(repo: { topics: string[]; name: string; description: string | null; listed: boolean }): boolean {
  return repo.listed || repo.topics.some((topic) => (SKILL_TOPICS as readonly string[]).includes(topic) || /skill/.test(topic)) ||
    /skill/i.test(repo.name) || /skill/i.test(repo.description ?? "");
}

/** A repository as GitHub's GraphQL API gives it. */
interface GitHubRepo {
  id: string;
  databaseId: number;
  nameWithOwner: string;
  description: string | null;
  stargazerCount: number;
  forkCount: number;
  createdAt: string;
  pushedAt: string | null;
  isArchived: boolean;
  isFork: boolean;
  primaryLanguage: { name: string } | null;
  repositoryTopics: { nodes: { topic: { name: string } }[] };
  owner: { avatarUrl: string; followers?: { totalCount: number } };
}

const REPO_FIELDS = "id databaseId nameWithOwner description stargazerCount forkCount createdAt pushedAt isArchived isFork primaryLanguage { name } " +
  "repositoryTopics(first: 20) { nodes { topic { name } } } owner { avatarUrl ... on User { followers { totalCount } } }";

class GitHub {
  used = 0;
  constructor(private token: string) {}

  get left() {
    return BUDGET - this.used;
  }

  async graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    // A busy GitHub answers with an HTML error page now and then; one more try usually goes through.
    for (let attempt = 0; ; attempt++) {
      this.used++;
      const response = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { authorization: "bearer " + this.token, "content-type": "application/json", "user-agent": "league-of-tokens-server" },
        body: JSON.stringify({ query, variables }),
      });
      const reply = response.ok ? ((await response.json()) as { data?: T; errors?: { message: string }[] }) : null;
      if (reply?.data) return reply.data;
      if (attempt >= 1 || this.left <= 0) throw new Error("GitHub: " + (reply?.errors?.[0]?.message ?? response.status));
    }
  }

  /** Repositories a search finds, `pages` pages of 50 at most. */
  async search(query: string, pages = 1): Promise<GitHubRepo[]> {
    const found: GitHubRepo[] = [];
    let after: string | null = null;
    for (let page = 0; page < pages && this.left > 0; page++) {
      const data: { search: { nodes: (GitHubRepo | null)[]; pageInfo: { endCursor: string | null; hasNextPage: boolean } } } = await this.graphql(
        "query($q: String!, $after: String) { search(type: REPOSITORY, query: $q, first: " + PAGE + ", after: $after) { pageInfo { endCursor hasNextPage } nodes { ... on Repository { " + REPO_FIELDS + " } } } }",
        { q: query, after });
      found.push(...data.search.nodes.filter((node): node is GitHubRepo => !!node?.databaseId));
      if (!data.search.pageInfo.hasNextPage) break;
      after = data.search.pageInfo.endCursor;
    }
    return found;
  }

  /** Repositories by GraphQL id, up to 50; ids GitHub no longer knows come back null. */
  async byIds(ids: string[]): Promise<(GitHubRepo | null)[]> {
    const data = await this.graphql<{ nodes: (GitHubRepo | null)[] }>("query($ids: [ID!]!) { nodes(ids: $ids) { ... on Repository { " + REPO_FIELDS + " } } }", { ids });
    return data.nodes;
  }

  /** Repositories by "owner/name", up to 50; missing ones are left out. */
  async byNames(names: string[]): Promise<GitHubRepo[]> {
    const fields = names.map((name, index) => {
      const [owner, repo] = name.split("/");
      return "r" + index + ": repository(owner: " + JSON.stringify(owner) + ", name: " + JSON.stringify(repo) + ") { " + REPO_FIELDS + " }";
    });
    const data = await this.graphql<Record<string, GitHubRepo | null>>("query { " + fields.join(" ") + " }").catch(() => ({}));
    return Object.values(data).filter((repo): repo is GitHubRepo => !!repo);
  }

  /** A repository's README as text, or "" when it has none. */
  async readme(name: string): Promise<string> {
    this.used++;
    const response = await fetch("https://api.github.com/repos/" + name + "/readme", {
      headers: { authorization: "bearer " + this.token, accept: "application/vnd.github.raw+json", "user-agent": "league-of-tokens-server" },
    });
    return response.ok ? response.text() : "";
  }
}

/** Hacker News points of stories that link to a repository, from HN's public search. */
async function hnPoints(name: string): Promise<number> {
  const response = await fetch("https://hn.algolia.com/api/v1/search?restrictSearchableAttributes=url&tags=story&hitsPerPage=20&query=" + encodeURIComponent("github.com/" + name));
  if (!response.ok) return 0;
  const reply = (await response.json()) as { hits: { url: string | null; points: number | null }[] };
  return reply.hits.filter((hit) => hit.url?.toLowerCase().includes("github.com/" + name.toLowerCase())).reduce((sum, hit) => sum + (hit.points ?? 0), 0);
}

const REDDIT_AGENT = "league-of-tokens-server/1.0 (+https://leagueoftokens.kohanacloud.com)";

/** An application-only Reddit token, or null without a Reddit app. Reddit refuses searches without one. */
async function redditToken(env: Env): Promise<string | null> {
  if (!env.REDDIT_CLIENT_ID || !env.REDDIT_CLIENT_SECRET) return null;
  const response = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: { authorization: "Basic " + btoa(env.REDDIT_CLIENT_ID + ":" + env.REDDIT_CLIENT_SECRET), "content-type": "application/x-www-form-urlencoded", "user-agent": REDDIT_AGENT },
    body: "grant_type=client_credentials",
  });
  return response.ok ? ((await response.json()) as { access_token?: string }).access_token ?? null : null;
}

/** The Reddit score of posts that link to a repository. */
async function redditPoints(token: string, name: string): Promise<number> {
  const response = await fetch("https://oauth.reddit.com/search?sort=top&t=all&limit=25&q=" + encodeURIComponent("url:github.com/" + name), {
    headers: { authorization: "bearer " + token, "user-agent": REDDIT_AGENT },
  });
  if (!response.ok) return 0;
  const reply = (await response.json()) as { data?: { children: { data: { url?: string; score?: number } }[] } };
  return (reply.data?.children ?? []).filter((post) => post.data.url?.toLowerCase().includes("github.com/" + name.toLowerCase()))
    .reduce((sum, post) => sum + Math.max(0, post.data.score ?? 0), 0);
}

/** The statement that stores a repository as GitHub gave it, and its stars for the day; one that is not about skills is kept hidden. */
function saveRepo(env: Env, repo: GitHubRepo, today: string, nowMs: number, listed: boolean) {
  const topics = repo.repositoryTopics.nodes.map((node) => node.topic.name);
  const hidden = repo.isArchived || repo.isFork || !isSkillRepo({ topics, name: repo.nameWithOwner, description: repo.description, listed });
  return [
    env.DB.prepare(
      `INSERT INTO skill_repos (id, node_id, full_name, description, owner_avatar, owner_followers, topics, category, language, created_at, pushed_at, stars, forks, first_seen, refreshed_at, gone)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
       ON CONFLICT (id) DO UPDATE SET node_id = excluded.node_id, full_name = excluded.full_name, description = excluded.description,
         owner_avatar = excluded.owner_avatar, owner_followers = excluded.owner_followers, topics = excluded.topics, category = excluded.category,
         language = excluded.language, pushed_at = excluded.pushed_at, stars = excluded.stars, forks = excluded.forks,
         refreshed_at = excluded.refreshed_at, gone = excluded.gone`,
    ).bind(repo.databaseId, repo.id, repo.nameWithOwner, repo.description?.slice(0, 300) ?? null, repo.owner.avatarUrl, repo.owner.followers?.totalCount ?? 0,
      JSON.stringify(topics), categoryOf(topics, repo.nameWithOwner), repo.primaryLanguage?.name ?? null, repo.createdAt.slice(0, 10), repo.pushedAt?.slice(0, 10) ?? null,
      repo.stargazerCount, repo.forkCount, today, nowMs, hidden ? 1 : 0),
    env.DB.prepare("INSERT INTO skill_stars (repo_id, day, stars) VALUES (?1, ?2, ?3) ON CONFLICT (repo_id, day) DO UPDATE SET stars = excluded.stars")
      .bind(repo.databaseId, today, repo.stargazerCount),
  ];
}

/**
 * One day's collection: find new and top skill repositories, refresh the rest, mark the ones curated lists link to and
 * ask Hacker News about the most promising new ones. Without GITHUB_COLLECT_TOKEN it does nothing.
 */
export async function collectSkills(env: Env, nowMs: number): Promise<{ saved: number; requests: number; failures: string[] } | null> {
  if (!env.GITHUB_COLLECT_TOKEN) return null;
  const github = new GitHub(env.GITHUB_COLLECT_TOKEN);
  const today = utcDay(nowMs);
  const since = utcDay(nowMs - 30 * DAY_MS);
  const found = new Map<number, GitHubRepo>();
  const keep = (repos: GitHubRepo[]) => repos.forEach((repo) => found.set(repo.databaseId, repo));
  // One step failing (GitHub busy, a list gone) leaves the others to do their part.
  const failures: string[] = [];
  const step = async (name: string, work: () => Promise<void>) => {
    try {
      await work();
    } catch (error) {
      failures.push(name + ": " + String(error));
    }
  };

  // The most starred of each topic, the new ones of each, and new ones that say what they are only in words.
  for (const topic of SKILL_TOPICS) await step("top " + topic, async () => keep(await github.search("topic:" + topic + " sort:stars", 2)));
  for (const topic of SKILL_TOPICS) await step("new " + topic, async () => keep(await github.search("topic:" + topic + " created:>=" + since + " sort:stars")));
  await step("new by words", async () => keep(await github.search("agent skill in:name,description created:>=" + since + " stars:>=5 sort:stars")));
  await step("new SKILL.md", async () => keep(await github.search("SKILL.md in:readme created:>=" + since + " stars:>=5 sort:stars")));

  // Curated lists: every repository they link to that is not known yet is looked up by name.
  const listed = new Map<string, string[]>();
  for (const list of CURATED_LISTS) {
    await step("list " + list, async () => {
      for (const name of linkedRepos(await github.readme(list))) listed.set(name, [...(listed.get(name) ?? []), list]);
    });
  }
  const known = new Set((await env.DB.prepare("SELECT lower(full_name) AS name FROM skill_repos").all<{ name: string }>()).results.map((row) => row.name));
  for (const repo of found.values()) known.add(repo.nameWithOwner.toLowerCase());
  const unknown = [...listed.keys()].filter((name) => !known.has(name) && !CURATED_LISTS.some((list) => list.toLowerCase() === name));
  for (let start = 0; start < unknown.length && github.left > 12; start += PAGE) {
    await step("listed", async () => keep(await github.byNames(unknown.slice(start, start + PAGE))));
  }

  // Everything else known, the longest unrefreshed first, as far as the budget goes.
  const seen = new Set([...found.values()].map((repo) => repo.id));
  const stale = (await env.DB.prepare("SELECT node_id FROM skill_repos ORDER BY gone ASC, refreshed_at ASC LIMIT 5000").all<{ node_id: string }>()).results
    .map((row) => row.node_id).filter((id) => !seen.has(id));
  for (let start = 0; start < stale.length && github.left > 2; start += PAGE) {
    await step("refresh", async () => {
      const batch = stale.slice(start, start + PAGE);
      const repos = await github.byIds(batch);
      keep(repos.filter((repo): repo is GitHubRepo => !!repo));
      // Gone from GitHub: kept for its history, no longer shown.
      const missing = batch.filter((_, index) => !repos[index]);
      if (missing.length) await env.DB.prepare("UPDATE skill_repos SET gone = 1 WHERE node_id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(missing)).run();
    });
  }

  const repos = [...found.values()];
  for (let start = 0; start < repos.length; start += 50) {
    await env.DB.batch(repos.slice(start, start + 50).flatMap((repo) => saveRepo(env, repo, today, nowMs, listed.has(repo.nameWithOwner.toLowerCase()))));
  }
  if (listed.size) {
    await env.DB.prepare("UPDATE skill_repos SET listed_in = COALESCE((SELECT json_group_array(l.value ->> '$[1]') FROM json_each(?1) AS l WHERE l.value ->> '$[0]' = lower(skill_repos.full_name)), '[]')")
      .bind(JSON.stringify([...listed].flatMap(([name, lists]) => lists.map((list) => [name, list])))).run();
  }

  // Hacker News and Reddit for the new repositories with the most stars that were not checked this week.
  const candidates = (await env.DB.prepare(
    "SELECT id, full_name FROM skill_repos WHERE gone = 0 AND created_at >= ?1 AND (hn_checked_at IS NULL OR hn_checked_at < ?2) ORDER BY stars DESC LIMIT ?3",
  ).bind(utcDay(nowMs - NEW_DAYS * DAY_MS), nowMs - 7 * DAY_MS, SOCIAL_CHECKS).all<{ id: number; full_name: string }>()).results;
  const reddit = candidates.length ? await redditToken(env).catch(() => null) : null;
  for (const candidate of candidates) {
    const [hn, posts] = await Promise.all([hnPoints(candidate.full_name).catch(() => 0), reddit ? redditPoints(reddit, candidate.full_name).catch(() => 0) : Promise.resolve(0)]);
    await env.DB.prepare("UPDATE skill_repos SET hn_points = ?2, reddit_points = ?3, hn_checked_at = ?4 WHERE id = ?1").bind(candidate.id, hn, posts, nowMs).run();
  }
  return { saved: repos.length, requests: github.used + candidates.length * (reddit ? 2 : 1) + (reddit ? 1 : 0), failures };
}

// ---- The skills page's view of the data ----

export const SKILL_PERIODS = ["week", "month"] as const;
export type SkillPeriod = (typeof SKILL_PERIODS)[number];
export const SKILL_CATEGORIES = ["all", "dev", "design", "agents", "productivity", "marketing", "media", "data", "science", "security", "collection", "other"] as const;

interface SkillRow {
  id: number;
  full_name: string;
  description: string | null;
  owner_avatar: string | null;
  owner_followers: number;
  topics: string;
  category: string;
  created_at: string;
  stars: number;
  forks: number;
  listed_in: string;
  hn_points: number;
  reddit_points: number;
  before: number | null;
}

export interface Skill {
  name: string;
  description: string | null;
  avatar: string | null;
  category: string;
  created: string;
  stars: number;
  /** Stars gained over the period, or over the days collected so far. */
  gain: number;
  /** Stars a day: over the period, or since the repository was made while there is no history yet. */
  perDay: number;
  lists: number;
  hnPoints: number;
  redditPoints: number;
  followers: number;
}

/**
 * The skills page: when collecting began and how many days it covers; the skills that gained most over the week or month
 * (or, before a day of history, the most stars a day since they were made); each category's stars, gain and daily totals;
 * the most promising new skills; and the most starred.
 */
export async function skillBoard(env: Env, period: SkillPeriod, category: string, nowMs: number) {
  const span = period === "week" ? 7 : 30;
  const days = await env.DB.prepare("SELECT MIN(day) AS first, MAX(day) AS last FROM skill_stars").first<{ first: string | null; last: string | null }>();
  if (!days?.last || !days.first) return null;
  const last = days.last;
  const base = utcDay((dayStartMs(last) ?? nowMs) - span * DAY_MS);
  const from = base > days.first ? base : days.first;
  const covered = Math.round(((dayStartMs(last) ?? 0) - (dayStartMs(from) ?? 0)) / DAY_MS);
  const rows = (await env.DB.prepare(
    `SELECT r.id, r.full_name, r.description, r.owner_avatar, r.owner_followers, r.topics, r.category, r.created_at, r.stars, r.forks, r.listed_in, r.hn_points, r.reddit_points,
       (SELECT s.stars FROM skill_stars s WHERE s.repo_id = r.id AND s.day >= ?1 ORDER BY s.day ASC LIMIT 1) AS before
     FROM skill_repos r WHERE r.gone = 0`,
  ).bind(from).all<SkillRow>()).results;
  const today = dayStartMs(last) ?? nowMs;
  const skills = rows.filter((row) => !looksInflated(row)).map((row): Skill => {
    const age = Math.max(1, Math.round((today - (dayStartMs(row.created_at) ?? today)) / DAY_MS));
    const gain = row.before === null ? 0 : row.stars - row.before;
    return {
      name: row.full_name, description: row.description, avatar: row.owner_avatar, category: row.category, created: row.created_at, stars: row.stars,
      gain, perDay: covered > 0 ? gain / Math.min(covered, age) : row.stars / age,
      lists: (JSON.parse(row.listed_in) as string[]).length, hnPoints: row.hn_points, redditPoints: row.reddit_points, followers: row.owner_followers,
    };
  });
  const inCategory = skills.filter((skill) => category === "all" || skill.category === category);
  // Lists of skills are not skills: they show in their own category and among the most starred, not as rising or new.
  const skillsOnly = inCategory.filter((skill) => category === "collection" || skill.category !== "collection");
  const newSince = utcDay(today - NEW_DAYS * DAY_MS);
  // Promise of a new skill: its pace, lifted by being on curated lists, by Hacker News and Reddit, and by an author people follow.
  const promise = (skill: Skill) => skill.perDay * (1 + 0.5 * skill.lists) * (1 + Math.log10(1 + skill.followers) / 4) + skill.hnPoints + skill.redditPoints / 2;

  const categories = SKILL_CATEGORIES.filter((name) => name !== "all").map((name) => {
    const members = skills.filter((skill) => skill.category === name);
    return { category: name, count: members.length, stars: members.reduce((sum, skill) => sum + skill.stars, 0), gain: members.reduce((sum, skill) => sum + skill.gain, 0) };
  }).filter((entry) => entry.count > 0).sort((a, b) => b.gain - a.gain || b.stars - a.stars);
  const daily = (await env.DB.prepare(
    "SELECT r.category, s.day, SUM(s.stars) AS stars FROM skill_stars s JOIN skill_repos r ON r.id = s.repo_id WHERE r.gone = 0 AND s.day >= ?1 GROUP BY r.category, s.day ORDER BY s.day",
  ).bind(utcDay(today - 30 * DAY_MS)).all<{ category: string; day: string; stars: number }>()).results;

  return {
    period, category, first: days.first, last, covered,
    tracked: skills.length,
    rising: [...skillsOnly].sort((a, b) => (covered > 0 ? b.gain - a.gain : b.perDay - a.perDay)).slice(0, 12),
    fresh: skillsOnly.filter((skill) => skill.created >= newSince && skill.stars < 20000).sort((a, b) => promise(b) - promise(a)).slice(0, 9),
    top: [...inCategory].sort((a, b) => b.stars - a.stars).slice(0, 10),
    categories: categories.map((entry) => ({ ...entry, series: daily.filter((row) => row.category === entry.category).map((row) => row.stars) })),
  };
}
