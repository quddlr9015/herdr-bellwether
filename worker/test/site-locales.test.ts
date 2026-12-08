import { expect, it } from "vitest";
import { localePath, pathLocale, preferredSiteLocale } from "../src/site-locales";
import { robotsPage, sitemapPage } from "../src/pages";

it("uses the explicit language preference ahead of the browser and ignores unknown values", () => {
  const headers = new Headers({ cookie: "other=1; lot_language=ja; other2=2", "accept-language": "ko-KR" });
  expect(preferredSiteLocale(headers)).toBe("ja");
  headers.set("cookie", "lot_language=unsupported");
  expect(preferredSiteLocale(headers)).toBe("ko");
});

it("honors browser language weights and falls back to English when no translation matches", () => {
  const headers = new Headers({ "accept-language": "fr-FR,ko;q=0.3,zh-CN;q=0.8,ja;q=0" });
  expect(preferredSiteLocale(headers)).toBe("zh-Hans");
  headers.set("accept-language", "zh-Hant-TW,fr-FR;q=0.8");
  expect(preferredSiteLocale(headers)).toBe("en");
});

it("publishes stable language paths and the canonical sitemap URL", async () => {
  expect(localePath("zh-Hans")).toBe("/zh-hans/");
  expect(pathLocale("/zh-hans/")).toBe("zh-Hans");
  expect(pathLocale("/ja")).toBe("ja");
  expect(pathLocale("/v1/")).toBeUndefined();
  const sitemap = await sitemapPage().text();
  for (const path of ["/en/", "/ko/", "/ja/", "/zh-hans/", "/privacy"]) {
    expect(sitemap).toContain(`<loc>https://leagueoftokens.kohanacloud.com${path}</loc>`);
  }
  expect(await robotsPage().text()).toContain("Sitemap: https://leagueoftokens.kohanacloud.com/sitemap.xml");
});
