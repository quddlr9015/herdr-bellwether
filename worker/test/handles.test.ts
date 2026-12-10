import { describe, expect, it } from "vitest";
import { handleFrom, handleOf } from "../src/accounts";

describe("handles", () => {
  it("takes 3 to 20 lowercase letters, digits, _ . and -, starting and ending with a letter or digit", () => {
    expect(handleOf("bivr")).toBe("bivr");
    expect(handleOf("  Kimchi-Dev ")).toBe("kimchi-dev");
    expect(handleOf("shiba_coder.ai")).toBe("shiba_coder.ai");
    expect(handleOf("960517")).toBe("960517");
  });

  it("refuses names that are not handles", () => {
    for (const value of ["ab", "비브르", "has space", "_lead", "trail.", "a".repeat(21), "emoji🔥", 42, null]) expect(handleOf(value)).toBeNull();
  });

  it("makes one from a name: Korean romanized, accents dropped, cut to 20 at a syllable", () => {
    expect(handleFrom("세계최강부자될래")).toBe("segyechoegangbuja");
    expect(handleFrom("헥토파스칼박치기")).toBe("hektopaseukalbakchi");
    expect(handleFrom("비브르🔥")).toBe("bibeureu");
    expect(handleFrom("José Núñez")).toBe("jose-nunez");
    expect(handleFrom("🔥🔥")).toBeNull();
  });
});
