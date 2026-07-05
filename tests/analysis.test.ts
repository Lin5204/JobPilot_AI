import { describe, expect, it } from "vitest";

import { createAnalysisSummary } from "@/lib/analysis";

describe("createAnalysisSummary", () => {
  it("returns a concise fit summary from resume and JD text", () => {
    const summary = createAnalysisSummary({
      resumeName: "Senior Frontend Resume.pdf",
      resumeText:
        "React TypeScript Next.js dashboard design AI workflow analytics",
      jdText:
        "We need a frontend engineer with React, Next.js, TypeScript, dashboard and AI product experience.",
    });

    expect(summary.score).toBeGreaterThanOrEqual(80);
    expect(summary.verdict).toBe("Highly aligned");
    expect(summary.highlights).toContain("React");
    expect(summary.gaps.length).toBeGreaterThan(0);
  });
});
