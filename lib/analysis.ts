export type AnalysisInput = {
  resumeName: string;
  resumeText: string;
  jdText: string;
};

export type AnalysisSummary = {
  score: number;
  verdict: "Highly aligned" | "Promising" | "Needs work";
  resumeName: string;
  highlights: string[];
  gaps: string[];
  nextActions: string[];
};

const SIGNALS = [
  "React",
  "Next.js",
  "TypeScript",
  "Dashboard",
  "AI",
  "Analytics",
  "Tailwind",
  "Agent",
  "Workflow",
  "Design",
];

const DEFAULT_GAPS = [
  "补充 1-2 个可量化项目结果",
  "把 JD 里的核心关键词放进项目描述",
  "准备一段 30 秒岗位匹配自我介绍",
];

export function createAnalysisSummary(input: AnalysisInput): AnalysisSummary {
  const resume = normalize(input.resumeText);
  const jd = normalize(input.jdText);
  const matchedSignals = SIGNALS.filter((signal) => {
    const normalizedSignal = normalize(signal);
    return resume.includes(normalizedSignal) && jd.includes(normalizedSignal);
  });
  const jdSignals = SIGNALS.filter((signal) => jd.includes(normalize(signal)));
  const coverage =
    jdSignals.length === 0 ? 0.55 : matchedSignals.length / jdSignals.length;
  const lengthSignal =
    input.resumeText.trim().length > 120 && input.jdText.trim().length > 180
      ? 10
      : 0;
  const score = clamp(Math.round(58 + coverage * 32 + lengthSignal), 52, 96);

  return {
    score,
    verdict:
      score >= 80 ? "Highly aligned" : score >= 68 ? "Promising" : "Needs work",
    resumeName: input.resumeName || "未命名简历",
    highlights:
      matchedSignals.length > 0
        ? matchedSignals.slice(0, 4)
        : ["岗位方向清晰", "可进一步强化关键词"],
    gaps: deriveGaps(jdSignals, matchedSignals),
    nextActions: [
      "优先强化摘要区与最近项目",
      "保留与 JD 高相关的技术栈和业务结果",
      "投递前快速检查关键词覆盖",
    ],
  };
}

function deriveGaps(jdSignals: string[], matchedSignals: string[]) {
  const missing = jdSignals
    .filter((signal) => !matchedSignals.includes(signal))
    .slice(0, 2)
    .map((signal) => `简历中对 ${signal} 的证据还不够明显`);

  return [...missing, ...DEFAULT_GAPS].slice(0, 3);
}

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
