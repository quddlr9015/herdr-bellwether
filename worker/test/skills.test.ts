import { describe, expect, it } from "vitest";
import { categoryOf, isSkillRepo, linkedRepos, looksInflated } from "../src/skills";

describe("skills page data", () => {
  it("files a repository by its topics and name, skipping the words every skill has", () => {
    expect(categoryOf(["agent-skills", "claude-code", "design", "frontend"], "pbakaus/impeccable")).toBe("design");
    expect(categoryOf(["agent-skills", "bug-bounty"], "someone/hunter")).toBe("security");
    expect(categoryOf(["awesome-list", "agent-skills"], "VoltAgent/awesome-agent-skills")).toBe("collection");
    expect(categoryOf(["agent-skills", "claude"], "anthropics/skills")).toBe("other");
  });

  it("reads the repositories a curated list links to, once each", () => {
    const markdown = "- [a](https://github.com/Owner/Repo) and https://github.com/owner/repo.git, [b](https://github.com/x/y-z/tree/main/skills), https://github.com/topics/ai";
    expect(linkedRepos(markdown)).toEqual(["owner/repo", "x/y-z"]);
  });

  it("tells skills from repositories a text search finds by chance", () => {
    expect(isSkillRepo({ topics: ["rust"], name: "someone/battery-monitor", description: "Battery levels", listed: false })).toBe(false);
    expect(isSkillRepo({ topics: ["rust"], name: "someone/battery-monitor", description: "Battery levels", listed: true })).toBe(true);
    expect(isSkillRepo({ topics: [], name: "someone/pixel-art", description: "An Agent Skill for pixel art", listed: false })).toBe(true);
  });

  it("flags stars that look bought: many stars and almost no forks", () => {
    expect(looksInflated({ stars: 200_000, forks: 12_000 })).toBe(false);
    expect(looksInflated({ stars: 50_000, forks: 40 })).toBe(true);
    expect(looksInflated({ stars: 900, forks: 0 })).toBe(false);
  });
});
