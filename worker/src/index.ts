import { avatarUrlOf, deleteAvatar, parseAvatar, readAvatar, saveAvatar } from "./avatars";
import { changeHandle, changeLogin, fillHandles, handleAvailability, handleChangeableAt, identitiesOf, linkIdentity, mergeAccounts, mergeSource, signInWith, unlinkIdentity, loginAvailability } from "./accounts";
import { deleteAccount, endSession, parseProvider, pollDeviceFlow, providersOf, requireUser, startDeviceFlow, updateSettings } from "./auth";
import { DAY_MS, dayStartMs, type PeriodKind, utcDay } from "./dates";
import type { Env, RateLimiter } from "./env";
import { HttpError, errorResponse, json, readJson } from "./http";
import { type Board, METRICS, type Metric, countries, leaderboard, leagueBoard, lifetime, profile, standing, PAGE } from "./leaderboard";
import { FAMILIES, PRICING, PRICING_VERSION, PROVIDERS } from "./pricing";
import { countryOf, saveUpload } from "./usage";
import { parseUpload } from "./validate";
import { DOWNLOADS, type DownloadTarget, downloadRedirect, joinPage, privacyPage, robotsPage, sitemapPage } from "./pages";
import { REDIRECTED_SITE_HOSTS, SITE_ORIGIN, SITE_PAGES, localePath, pathLocale, pathPage, preferredSiteLocale, sitePath } from "./site-locales";
import { downloadPage, homePage, modelsPage, rankPage, skillsPage } from "./site";
import { MODEL_METRICS, MODEL_PERIODS, type ModelMetric, type ModelPeriod, modelBoard } from "./models";
import { createLeague, joinLeague, leaveLeague, myLeagues, parseInviteCode, parseLeagueName, renameLeague, requireMember } from "./leagues";
import { clientUpdates } from "./updates";
import { finalizeSeasons, seasonsOf } from "./seasons";
import { collectSkills } from "./skills";
import LOGO_PNG from "./assets/logo.png";
import { ART } from "./art";

const MAX_UPLOAD_BYTES = 512 * 1024;
const PUBLIC_TTL_S = 60;
const PRICING_TTL_S = 60 * 60;
/** The website's pages read the boards, so they are cached at the edge like the boards, a little longer. */
const SITE_TTL_S = 5 * 60;
const UPDATES_TTL_S = 5 * 60;
const HISTORY_DAYS = 400;
const PERIOD_KINDS: readonly PeriodKind[] = ["day", "week", "month"];
/** A login in a path is percent-encoded when it has letters outside ASCII. */
const PROFILE_PATH = /^\/v1\/users\/([^/]{1,400})$/;
const AVATAR_PATH = /^\/v1\/avatars\/(\d{1,15})$/;
const DOWNLOAD_PATH = /^\/download\/([a-z0-9-]{1,20})$/;
const IDENTITY_PATH = /^\/v1\/me\/identities\/(github|google)\/([A-Za-z0-9_-]{1,64})$/;
const LEAGUE_PATH = /^\/v1\/leagues\/(\d{1,15})$/;
const LEAGUE_BOARD_PATH = /^\/v1\/leagues\/(\d{1,15})\/board$/;
const JOIN_PATH = /^\/join\/([A-Za-z0-9-]{1,20})$/;
const MAX_AVATAR_REQUEST_BYTES = 100 * 1024;
const KNOWN_PATHS = [
  "/v1/health", "/v1/pricing", "/v1/updates", "/v1/leaderboard", "/v1/countries", "/v1/auth/device", "/v1/auth/token", "/v1/auth/logout",
  "/v1/me", "/v1/me/avatar", "/v1/me/merge", "/v1/me/seasons", "/v1/me/login-check", "/v1/me/handle-check", "/v1/usage", "/v1/leagues", "/v1/leagues/join", "/v1/models",
];

async function limit(limiter: RateLimiter, key: string): Promise<void> {
  const { success } = await limiter.limit({ key });
  if (!success) throw new HttpError(429, "rate_limited", "Too many requests. Try again in a minute.");
}

const clientIp = (request: Request) => request.headers.get("cf-connecting-ip") ?? "unknown";

/** Signed-in endpoints: an IP limit first, so made-up tokens cannot hammer the session lookup. */
async function signedIn(request: Request, env: Env, nowMs: number) {
  await limit(env.READ_LIMITER, clientIp(request));
  return requireUser(request, env, nowMs);
}

/** period, metric and date query parameters, defaulting to today's daily cost ranking. */
function rankingQuery(url: URL, nowMs: number) {
  const kind = (url.searchParams.get("period") ?? "day") as PeriodKind;
  const metric = (url.searchParams.get("metric") ?? "cost") as Metric;
  const day = url.searchParams.get("date") ?? utcDay(nowMs);
  if (!PERIOD_KINDS.includes(kind)) throw new HttpError(400, "bad_period");
  // Own keys only: "constructor" or "toString" are in every object.
  if (!Object.hasOwn(METRICS, metric)) throw new HttpError(400, "bad_metric");
  // Herdr mods still ask for "codex", the name GPT models had before every maker got a board.
  const asked = url.searchParams.get("family") ?? "all";
  const board = (asked === "codex" ? "gpt" : asked) as Board;
  if (board !== "all" && !(FAMILIES as readonly string[]).includes(board)) throw new HttpError(400, "bad_family");
  if (board !== "all" && metric === "commits") throw new HttpError(400, "bad_metric", "Commits are not split by model family.");
  const start = dayStartMs(day);
  if (start === null || start > nowMs + DAY_MS || start < nowMs - HISTORY_DAYS * DAY_MS) throw new HttpError(400, "bad_date");
  // One country's board: an ISO 3166-1 alpha-2 code.
  const country = url.searchParams.get("country");
  if (country !== null && !/^[A-Z]{2}$/.test(country)) throw new HttpError(400, "bad_country");
  return { kind, metric, day, board, country };
}

/**
 * Public answers are identical for everyone, so they are cached at the edge.
 * Only a cache miss counts against the caller's read limit.
 */
async function cachedPublic(request: Request, env: Env, ctx: ExecutionContext, cacheUrl: string, ttlS: number, produce: () => Promise<Response>) {
  const cacheKey = new Request(cacheUrl);
  const hit = await caches.default.match(cacheKey);
  if (hit) return hit;
  await limit(env.READ_LIMITER, clientIp(request));
  const response = await produce();
  if (response.ok) {
    response.headers.set("cache-control", `public, max-age=${ttlS}`);
    ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
  }
  return response;
}

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const nowMs = Date.now();
  const endpoint = `${request.method} ${url.pathname}`;

  if (request.method === "GET" || request.method === "HEAD") {
    const locale = pathLocale(url.pathname);
    const sitePage = pathPage(url.pathname);
    // A page asked for without a language ("/models") opens in the visitor's.
    const bare = SITE_PAGES.find((name) => url.pathname === "/" + name || url.pathname === "/" + name + "/");
    let page: Response | undefined;
    if (url.pathname === "/") {
      // Answered per visitor's language, so not cached; it reads the boards, so it counts against the read limit.
      await limit(env.READ_LIMITER, clientIp(request));
      page = await homePage(env, preferredSiteLocale(request.headers), true);
    }
    else if (locale) {
      const canonicalPath = localePath(locale);
      page = url.pathname === canonicalPath
        ? await cachedPublic(request, env, ctx, url.origin + canonicalPath, SITE_TTL_S, () => homePage(env, locale))
        : Response.redirect(new URL(canonicalPath + url.search, url).href, 308);
    } else if (sitePage) {
      const { locale: pageLocale, page: name } = sitePage;
      if (url.pathname !== sitePath(pageLocale, name)) page = Response.redirect(new URL(sitePath(pageLocale, name) + url.search, url).href, 308);
      else if (name === "rank") page = await cachedPublic(request, env, ctx, url.href, SITE_TTL_S, () => rankPage(env, pageLocale, url));
      else if (name === "models") page = await cachedPublic(request, env, ctx, url.href, SITE_TTL_S, () => modelsPage(env, pageLocale, url));
      else if (name === "skills") page = await cachedPublic(request, env, ctx, url.href, SITE_TTL_S, () => skillsPage(env, pageLocale, url));
      else page = await downloadPage(pageLocale);
    } else if (bare) {
      page = Response.redirect(new URL(sitePath(preferredSiteLocale(request.headers), bare) + url.search, url).href, 302);
    } else if (url.pathname === "/privacy") page = privacyPage();
    else if (url.pathname === "/logo.png") page = new Response(LOGO_PNG, { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" } });
    else if (url.pathname.startsWith("/art/") && Object.hasOwn(ART, url.pathname.slice(5))) {
      page = new Response(ART[url.pathname.slice(5)], { headers: { "content-type": "image/webp", "cache-control": "public, max-age=604800" } });
    }
    else if (url.pathname === "/robots.txt") page = robotsPage();
    else if (url.pathname === "/sitemap.xml") page = sitemapPage();
    if (page) return request.method === "HEAD" ? new Response(null, page) : page;
  }

  switch (endpoint) {

    case "GET /v1/health":
      // Clients check `providers` before sending rows from newer tools, so an older server keeps taking their uploads.
      // `sign_in` lists the sign-in providers this deployment offers.
      return json({ ok: true, pricing_version: PRICING_VERSION, providers: PROVIDERS, families: FAMILIES, sign_in: providersOf(env) });

    case "GET /v1/pricing":
      return cachedPublic(request, env, ctx, `${url.origin}/v1/pricing?v=${PRICING_VERSION}`, PRICING_TTL_S, async () => json(PRICING));

    case "GET /v1/updates":
      return cachedPublic(request, env, ctx, `${url.origin}/v1/updates`, UPDATES_TTL_S, async () => json(await clientUpdates(env)));

    case "GET /v1/leaderboard": {
      const { kind, metric, day, board, country } = rankingQuery(url, nowMs);
      // A page of the board: offset is a multiple of 100, from 0 (the top).
      const offset = Number(url.searchParams.get("offset") ?? "0");
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000 || offset % PAGE !== 0) throw new HttpError(400, "bad_offset");
      const cacheUrl = `${url.origin}/v1/leaderboard?period=${kind}&metric=${metric}&date=${day}&family=${board}&country=${country ?? ""}&offset=${offset}`;
      return cachedPublic(request, env, ctx, cacheUrl, PUBLIC_TTL_S, async () =>
        json({ ...(await leaderboard(env, url.origin, kind, metric, day, board, country, offset)), generated_at: new Date(nowMs).toISOString() }));
    }

    case "GET /v1/models": {
      // The models board the website shows: period month, last-month or week (the last 7 days); metric tokens, users or cost.
      const period = url.searchParams.get("period") ?? "month";
      const metric = url.searchParams.get("metric") ?? "tokens";
      if (!(MODEL_PERIODS as readonly string[]).includes(period)) throw new HttpError(400, "bad_period");
      if (!(MODEL_METRICS as readonly string[]).includes(metric)) throw new HttpError(400, "bad_metric");
      const today = utcDay(nowMs);
      const cacheUrl = url.origin + "/v1/models?period=" + period + "&metric=" + metric + "&date=" + today;
      return cachedPublic(request, env, ctx, cacheUrl, PUBLIC_TTL_S, async () =>
        json({ ...(await modelBoard(env, period as ModelPeriod, metric as ModelMetric, today)), generated_at: new Date(nowMs).toISOString() }));
    }

    case "GET /v1/countries": {
      const { kind, day } = rankingQuery(url, nowMs);
      const cacheUrl = `${url.origin}/v1/countries?period=${kind}&date=${day}`;
      return cachedPublic(request, env, ctx, cacheUrl, PUBLIC_TTL_S, async () =>
        json({ ...(await countries(env, kind, day)), generated_at: new Date(nowMs).toISOString() }));
    }

    case "POST /v1/auth/device": {
      await limit(env.AUTH_LIMITER, clientIp(request));
      // Clients from before Google send no body and mean GitHub.
      const body = request.headers.get("content-type") ? await readJson(request, 1024) : {};
      return json(await startDeviceFlow(env, parseProvider(env, (body as { provider?: unknown })?.provider)));
    }

    case "POST /v1/auth/token": {
      await limit(env.AUTH_LIMITER, clientIp(request));
      const body = (await readJson(request, 4096)) as { device_code?: unknown; provider?: unknown; link?: unknown } | null;
      const deviceCode = body?.device_code;
      if (typeof deviceCode !== "string" || !/^[A-Za-z0-9_./~+-]{8,512}$/.test(deviceCode)) throw new HttpError(400, "bad_device_code");
      // With `link`, the approved sign-in is added to the account of the session sending it.
      const linking = body?.link === true ? await signedIn(request, env, nowMs) : null;
      const result = await pollDeviceFlow(env, ctx, parseProvider(env, body?.provider), deviceCode);
      if (result.status !== "approved") return json(result);
      return json(linking ? await linkIdentity(env, linking, result.identity, nowMs) : await signInWith(env, result.identity, nowMs));
    }

    case "POST /v1/auth/logout": {
      const user = await signedIn(request, env, nowMs);
      await endSession(env, user);
      return json({ ok: true });
    }

    case "GET /v1/me": {
      let user = await signedIn(request, env, nowMs);
      // An account still on its placeholder handle gets one made for it now.
      if (user.handle === "user" + user.id && user.handle_changed_at === null && (await fillHandles(env, user.id)) > 0) user = await signedIn(request, env, nowMs);
      const { kind, metric, day, board, country } = rankingQuery(url, nowMs);
      const mine = await standing(env, url.origin, user.id, kind, metric, day, board, country);
      // Only the account call the clients make after each upload asks for the total of every month.
      const total = url.searchParams.has("lifetime") ? { lifetime: await lifetime(env, user.id) } : {};
      return json({
        user: {
          login: user.login, login_source: user.login_source, avatar_url: avatarUrlOf(url.origin, user),
          // The account's own name, and when it may be changed next (null: now). Clients from before handles ignore them.
          handle: user.handle, handle_changeable_at: handleChangeableAt(user),
          // The provider picture (GitHub's, else Google's), offered even while another is shown; named before Google sign-in.
          github_avatar_url: user.avatar_url, country: user.country, identities: await identitiesOf(env, user.id),
        },
        settings: {
          listed: user.listed, share_commits: user.share_commits, share_country: user.share_country, show_flag: user.show_flag,
          avatar: user.avatar_choice, has_custom_avatar: user.has_custom_avatar, partner: user.partner,
        },
        ...mine,
        ...total,
      });
    }

    case "GET /v1/me/seasons": {
      const user = await signedIn(request, env, nowMs);
      return json({ seasons: await seasonsOf(env, user.id) });
    }

    case "PATCH /v1/me": {
      const user = await signedIn(request, env, nowMs);
      await limit(env.WRITE_LIMITER, `user:${user.id}`);
      const body = await readJson(request, 1024);
      const { login, handle } = (body as { login?: unknown; handle?: unknown } | null) ?? {};
      // The handle first: when it is refused, the name is not changed either.
      const newHandle = handle === undefined ? user.handle : await changeHandle(env, user, handle, nowMs);
      const changed = login === undefined ? user.login : await changeLogin(env, user, login, nowMs);
      return json({ login: changed, handle: newHandle, settings: await updateSettings(env, user, body, nowMs) });
    }

    // Whether a login is free and allowed, asked while it is typed: { available, reason: null | "bad_login" | "login_taken" }.
    case "GET /v1/me/login-check": {
      const user = await signedIn(request, env, nowMs);
      await limit(env.READ_LIMITER, `user:${user.id}`);
      return json(await loginAvailability(env, user, url.searchParams.get("login")));
    }

    // Whether a handle is free and allowed: { available, reason: null | "bad_handle" | "handle_taken" }.
    case "GET /v1/me/handle-check": {
      const user = await signedIn(request, env, nowMs);
      await limit(env.READ_LIMITER, `user:${user.id}`);
      return json(await handleAvailability(env, user, url.searchParams.get("handle")));
    }

    case "POST /v1/me/merge": {
      const user = await signedIn(request, env, nowMs);
      await limit(env.WRITE_LIMITER, `user:${user.id}`);
      const from = await mergeSource(env, user.id, (await readJson(request, 1024) as { merge_token?: unknown } | null)?.merge_token, nowMs);
      const exists = await env.DB.prepare("SELECT 1 AS yes FROM users WHERE id = ?1").bind(from).first();
      if (!exists) throw new HttpError(404, "not_found", "That account no longer exists.");
      await mergeAccounts(env, user, from, nowMs);
      return json({ ok: true });
    }

    case "DELETE /v1/me": {
      const user = await signedIn(request, env, nowMs);
      await deleteAccount(env, user);
      return json({ ok: true });
    }

    case "PUT /v1/me/avatar": {
      const user = await signedIn(request, env, nowMs);
      await limit(env.WRITE_LIMITER, `user:${user.id}`);
      await saveAvatar(env, user.id, parseAvatar(await readJson(request, MAX_AVATAR_REQUEST_BYTES)), nowMs);
      return json({ avatar_url: avatarUrlOf(url.origin, { ...user, avatar_choice: "custom", avatar_version: nowMs }) });
    }

    case "DELETE /v1/me/avatar": {
      const user = await signedIn(request, env, nowMs);
      await deleteAvatar(env, user.id, nowMs);
      return json({ ok: true });
    }

    case "POST /v1/usage": {
      const user = await signedIn(request, env, nowMs);
      await limit(env.WRITE_LIMITER, `user:${user.id}`);
      const upload = parseUpload(await readJson(request, MAX_UPLOAD_BYTES), nowMs);
      return json({ ok: true, ...(await saveUpload(env, user.id, user.share_commits, upload, nowMs, countryOf(request.cf))) });
    }

    case "GET /v1/leagues": {
      const user = await signedIn(request, env, nowMs);
      return json({ leagues: await myLeagues(env, user.id) });
    }

    case "POST /v1/leagues": {
      const user = await signedIn(request, env, nowMs);
      await limit(env.WRITE_LIMITER, `user:${user.id}`);
      const name = parseLeagueName((await readJson(request, 1024) as { name?: unknown } | null)?.name);
      return json({ league: await createLeague(env, user.id, name, nowMs) });
    }

    case "POST /v1/leagues/join": {
      const user = await signedIn(request, env, nowMs);
      // The sign-in limit, so invite codes cannot be guessed quickly.
      await limit(env.AUTH_LIMITER, `join:${user.id}`);
      const code = parseInviteCode((await readJson(request, 1024) as { code?: unknown } | null)?.code);
      return json({ league: await joinLeague(env, user.id, code, nowMs) });
    }
  }

  const leagueId = LEAGUE_PATH.exec(url.pathname)?.[1];
  if (leagueId && request.method === "DELETE") {
    const user = await signedIn(request, env, nowMs);
    await leaveLeague(env, user.id, Number(leagueId));
    return json({ ok: true });
  }
  if (leagueId && request.method === "PATCH") {
    const user = await signedIn(request, env, nowMs);
    await limit(env.WRITE_LIMITER, `user:${user.id}`);
    const name = parseLeagueName((await readJson(request, 1024) as { name?: unknown } | null)?.name);
    return json({ league: await renameLeague(env, user.id, Number(leagueId), name) });
  }

  const boardLeagueId = LEAGUE_BOARD_PATH.exec(url.pathname)?.[1];
  if (boardLeagueId && request.method === "GET") {
    const user = await signedIn(request, env, nowMs);
    await requireMember(env, user.id, Number(boardLeagueId));
    const { kind, metric, day, board } = rankingQuery(url, nowMs);
    return json(await leagueBoard(env, url.origin, Number(boardLeagueId), user.id, kind, metric, day, board));
  }

  const joinCode = JOIN_PATH.exec(url.pathname)?.[1];
  if (joinCode && request.method === "GET") return joinPage(joinCode);

  const identity = IDENTITY_PATH.exec(url.pathname);
  if (identity && request.method === "DELETE") {
    const user = await signedIn(request, env, nowMs);
    await unlinkIdentity(env, user, identity[1]!, identity[2]!, nowMs);
    return json({ identities: await identitiesOf(env, user.id) });
  }

  // Uploaded pictures: their URL carries the upload's version, so a response never goes stale.
  const download = DOWNLOAD_PATH.exec(url.pathname)?.[1];
  if (download && request.method === "GET" && Object.hasOwn(DOWNLOADS, download)) return downloadRedirect(download as DownloadTarget);

  const avatarId = AVATAR_PATH.exec(url.pathname)?.[1];
  if (avatarId && request.method === "GET") {
    const avatar = await readAvatar(env, Number(avatarId));
    if (!avatar) throw new HttpError(404, "not_found", "No uploaded picture for that account.");
    return new Response(avatar.bytes, {
      headers: { "content-type": avatar.type, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
    });
  }

  const login = loginInPath(PROFILE_PATH.exec(url.pathname)?.[1]);
  if (login && request.method === "GET") {
    const cacheUrl = `${url.origin}/v1/users/${encodeURIComponent(login.toLowerCase())}?day=${utcDay(nowMs)}`;
    return cachedPublic(request, env, ctx, cacheUrl, PUBLIC_TTL_S, async () => {
      const found = await profile(env, url.origin, login, nowMs);
      if (!found) throw new HttpError(404, "not_found", "No public profile with that login.");
      return json(found);
    });
  }
  if (KNOWN_PATHS.includes(url.pathname) || login) throw new HttpError(405, "method_not_allowed");
  throw new HttpError(404, "not_found");
}

/** The login a profile path names, decoded and composed; null when there is none or it cannot be decoded. */
function loginInPath(encoded: string | undefined): string | null {
  if (!encoded) return null;
  try {
    return decodeURIComponent(encoded).normalize("NFC");
  } catch {
    return null;
  }
}

/** Daily cleanup: expired sessions and anything older than the history window. */
async function cleanUp(env: Env, nowMs: number): Promise<void> {
  const cutoff = utcDay(nowMs - HISTORY_DAYS * DAY_MS);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?1").bind(nowMs),
    env.DB.prepare("DELETE FROM device_days WHERE day < ?1").bind(cutoff),
    env.DB.prepare("DELETE FROM commit_marks WHERE day < ?1").bind(cutoff),
    env.DB.prepare("DELETE FROM period_totals WHERE period LIKE 'd%' AND substr(period, 2) < ?1").bind(cutoff),
  ]);
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    try {
      const url = new URL(request.url);
      if (REDIRECTED_SITE_HOSTS.includes(url.hostname)) return Response.redirect(SITE_ORIGIN + url.pathname + url.search, 308);
      return await route(request, env, ctx);
    } catch (error) {
      if (error instanceof HttpError) {
        return errorResponse(error, error.status === 429 ? { "retry-after": "60" } : {});
      }
      console.error("unhandled", error instanceof Error ? error.stack : String(error));
      return errorResponse(new HttpError(500, "internal_error", "Something went wrong."));
    }
  },

  async scheduled(_event, env, ctx): Promise<void> {
    const nowMs = Date.now();
    ctx.waitUntil(Promise.all([cleanUp(env, nowMs), finalizeSeasons(env, nowMs), fillHandles(env),
      collectSkills(env, nowMs).then((result) => console.log("skills", JSON.stringify(result))).catch((error) => console.error("skills", String(error)))]));
  },
} satisfies ExportedHandler<Env>;





