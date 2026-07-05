"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  ClipboardList,
  FileText,
  Sparkles,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  createAnalysisSummary,
  type AnalysisSummary,
} from "@/lib/analysis";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type StepId = "upload" | "jd" | "analysis";

type WorkflowState = {
  resumeName: string;
  resumeText: string;
  jdText: string;
};

const STORAGE_KEY = "jobpilot.workflow.v1";

const emptyWorkflowState: WorkflowState = {
  resumeName: "",
  resumeText: "",
  jdText: "",
};

const steps: Array<{
  id: StepId;
  title: string;
  description: string;
  href: string;
  icon: typeof Upload;
}> = [
  {
    id: "upload",
    title: "上传简历",
    description: "导入候选人基础信息",
    href: "/upload",
    icon: Upload,
  },
  {
    id: "jd",
    title: "输入 JD",
    description: "粘贴目标岗位描述",
    href: "/jd",
    icon: BriefcaseBusiness,
  },
  {
    id: "analysis",
    title: "分析结果",
    description: "查看简洁匹配摘要",
    href: "/analysis",
    icon: BarChart3,
  },
];

const starterResume =
  "React, TypeScript, Next.js 前端工程师。负责 Dashboard、AI 工作流、数据分析页面、Tailwind 与组件设计系统。";

const starterJd =
  "我们正在寻找一名前端工程师，负责 React、Next.js、TypeScript 产品界面开发，建设 AI 工作流 Dashboard，并优化分析结果展示体验。";

export function WorkflowApp({ activeStep }: { activeStep: StepId }) {
  const router = useRouter();
  const [state, setState] = useState<WorkflowState>(() =>
    readStoredWorkflowState(),
  );

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const summary = useMemo<AnalysisSummary>(() => {
    return createAnalysisSummary({
      resumeName: state.resumeName,
      resumeText: state.resumeText,
      jdText: state.jdText,
    });
  }, [state]);

  const progress = getProgress(activeStep);
  const hasResume = state.resumeName.length > 0 || state.resumeText.length > 0;
  const hasJd = state.jdText.trim().length > 0;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-4 px-4 py-4 md:flex-row md:px-6 lg:px-8">
        <aside className="flex shrink-0 flex-col justify-between rounded-lg border border-border/70 bg-card/70 p-4 backdrop-blur md:sticky md:top-4 md:h-[calc(100vh-2rem)] md:w-80">
          <div className="flex flex-col gap-8">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Sparkles className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold">JobPilot AI</p>
                <p className="truncate text-xs text-muted-foreground">
                  Resume to JD fit brief
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>分析流程</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} />
            </div>

            <nav className="flex flex-col gap-2">
              {steps.map((step) => {
                const Icon = step.icon;
                const selected = step.id === activeStep;
                const completed =
                  (step.id === "upload" && hasResume) ||
                  (step.id === "jd" && hasJd) ||
                  (step.id === "analysis" && hasResume && hasJd);

                return (
                  <Link
                    key={step.id}
                    href={step.href}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg border border-transparent p-3 text-left transition-colors hover:bg-accent",
                      selected && "border-border bg-accent/70",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-md bg-secondary text-muted-foreground",
                        selected && "bg-primary text-primary-foreground",
                      )}
                    >
                      {completed ? (
                        <Check className="size-4" />
                      ) : (
                        <Icon className="size-4" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {step.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {step.description}
                      </span>
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-8 flex flex-col gap-3 rounded-lg bg-muted p-4">
            <p className="text-sm font-medium">本地前端演示</p>
            <p className="text-xs leading-5 text-muted-foreground">
              文件、JD 和结果都只保存在浏览器本地状态，不上传、不请求后端。
            </p>
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col gap-4">
          <Header activeStep={activeStep} />
          {activeStep === "upload" ? (
            <UploadPanel
              state={state}
              onChange={setState}
              onNext={() => router.push("/jd")}
            />
          ) : null}
          {activeStep === "jd" ? (
            <JdPanel
              state={state}
              onChange={setState}
              onBack={() => router.push("/upload")}
              onNext={() => router.push("/analysis")}
            />
          ) : null}
          {activeStep === "analysis" ? (
            <AnalysisPanel
              summary={summary}
              hasResume={hasResume}
              hasJd={hasJd}
              onBack={() => router.push("/jd")}
              onReset={() => {
                setState(emptyWorkflowState);
                router.push("/upload");
              }}
            />
          ) : null}
        </section>
      </div>
    </main>
  );
}

function Header({ activeStep }: { activeStep: StepId }) {
  const current = steps.find((step) => step.id === activeStep) ?? steps[0];

  return (
    <header className="rounded-lg border border-border/70 bg-card/50 px-5 py-4 backdrop-blur">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">JobPilot AI / MVP Flow</p>
          <h1 className="text-2xl font-semibold tracking-normal md:text-3xl">
            {current.title}
          </h1>
        </div>
        <Badge variant="secondary">Dark mode</Badge>
      </div>
    </header>
  );
}

function UploadPanel({
  state,
  onChange,
  onNext,
}: {
  state: WorkflowState;
  onChange: (state: WorkflowState) => void;
  onNext: () => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <Card className="min-h-[520px]">
        <CardHeader>
          <CardTitle>导入你的简历</CardTitle>
          <CardDescription>
            选择文件或粘贴摘要内容，前端会把它作为本地分析输入。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border bg-muted/40 px-6 text-center transition-colors hover:bg-muted">
            <div className="flex size-12 items-center justify-center rounded-lg bg-secondary">
              <FileText className="size-6 text-muted-foreground" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">
                {state.resumeName || "点击选择 PDF / DOCX 简历"}
              </span>
              <span className="text-xs text-muted-foreground">
                当前为前端演示，仅读取文件名，不上传文件
              </span>
            </div>
            <Input
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                onChange({
                  ...state,
                  resumeName: file.name,
                  resumeText: state.resumeText || starterResume,
                });
              }}
            />
          </label>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium" htmlFor="resume-summary">
              简历摘要
            </label>
            <Textarea
              id="resume-summary"
              value={state.resumeText}
              placeholder="粘贴你的技术栈、项目经历、目标岗位方向..."
              className="min-h-40 resize-none"
              onChange={(event) =>
                onChange({ ...state, resumeText: event.target.value })
              }
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              data-testid="use-sample-resume"
              onClick={() =>
                onChange({
                  ...state,
                  resumeName: "Frontend Resume.pdf",
                  resumeText: starterResume,
                })
              }
            >
              使用示例简历
            </Button>
            <Button type="button" data-testid="go-to-jd" onClick={onNext}>
              下一步
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <InsightBlock
          title="页面目标"
          body="这一步只负责确认候选人材料已进入流程，不做解析、不请求模型。"
          icon={Upload}
        />
        <InsightBlock
          title="建议输入"
          body="为了得到更好的摘要结果，简历摘要里最好包含技术栈、项目类型、业务结果和目标方向。"
          icon={ClipboardList}
        />
      </div>
    </div>
  );
}

function JdPanel({
  state,
  onChange,
  onBack,
  onNext,
}: {
  state: WorkflowState;
  onChange: (state: WorkflowState) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const jdLength = state.jdText.trim().length;

  return (
    <Card className="min-h-[600px]">
      <CardHeader>
        <CardTitle>粘贴目标 JD</CardTitle>
        <CardDescription>
          输入岗位描述后，结果页会生成简洁匹配分数、亮点和下一步建议。
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium" htmlFor="jd-text">
            岗位描述
          </label>
          <Textarea
            id="jd-text"
            value={state.jdText}
            placeholder="粘贴 JD：职责、要求、技术栈、岗位方向..."
            className="min-h-80 resize-none"
            onChange={(event) =>
              onChange({ ...state, jdText: event.target.value })
            }
          />
        </div>

        <div className="flex flex-col gap-3 rounded-lg bg-muted p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">JD 完整度</p>
            <p className="text-xs text-muted-foreground">
              已输入 {jdLength} 个字符，建议至少覆盖职责和硬性要求。
            </p>
          </div>
          <Badge variant={jdLength > 120 ? "default" : "secondary"}>
            {jdLength > 120 ? "可分析" : "可继续补充"}
          </Badge>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button type="button" variant="outline" onClick={onBack}>
            返回简历
          </Button>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="secondary"
              data-testid="use-sample-jd"
              onClick={() => onChange({ ...state, jdText: starterJd })}
            >
              使用示例 JD
            </Button>
            <Button type="button" data-testid="go-to-analysis" onClick={onNext}>
              查看结果
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function AnalysisPanel({
  summary,
  hasResume,
  hasJd,
  onBack,
  onReset,
}: {
  summary: AnalysisSummary;
  hasResume: boolean;
  hasJd: boolean;
  onBack: () => void;
  onReset: () => void;
}) {
  const ready = hasResume && hasJd;

  if (!ready) {
    return (
      <Card className="min-h-[520px]">
        <CardHeader>
          <CardTitle>还缺少输入</CardTitle>
          <CardDescription>
            请先上传简历并输入 JD，再查看简洁分析摘要。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/upload">回到第一步</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <Card className="min-h-[520px]">
        <CardHeader>
          <CardTitle>匹配摘要</CardTitle>
          <CardDescription>{summary.resumeName}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 rounded-lg bg-muted p-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Fit score</p>
                <p className="text-6xl font-semibold tracking-normal">
                  {summary.score}
                </p>
              </div>
              <Badge>{summary.verdict}</Badge>
            </div>
            <Progress value={summary.score} />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Metric label="亮点" value={summary.highlights.length} />
            <Metric label="缺口" value={summary.gaps.length} />
            <Metric label="动作" value={summary.nextActions.length} />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
            <Button type="button" variant="outline" onClick={onBack}>
              调整 JD
            </Button>
            <Button type="button" variant="secondary" onClick={onReset}>
              重新开始
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <SummaryList
          title="匹配亮点"
          items={summary.highlights}
          icon={Check}
        />
        <SummaryList
          title="需要补强"
          items={summary.gaps}
          icon={ClipboardList}
        />
        <SummaryList
          title="下一步"
          items={summary.nextActions}
          icon={ArrowRight}
        />
      </div>
    </div>
  );
}

function InsightBlock({
  title,
  body,
  icon: Icon,
}: {
  title: string;
  body: string;
  icon: typeof Upload;
}) {
  return (
    <div className="rounded-lg border border-border/70 bg-card/50 p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary">
          <Icon className="size-4 text-muted-foreground" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-sm leading-6 text-muted-foreground">{body}</p>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border/70 bg-card/60 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function SummaryList({
  title,
  items,
  icon: Icon,
}: {
  title: string;
  items: string[];
  icon: typeof Check;
}) {
  return (
    <div className="rounded-lg border border-border/70 bg-card/50 p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-8 items-center justify-center rounded-md bg-secondary">
          <Icon className="size-4 text-muted-foreground" />
        </span>
        <h2 className="text-base font-semibold">{title}</h2>
      </div>
      <Separator className="my-4" />
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-sm leading-6">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
            <span className="text-muted-foreground">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function getProgress(step: StepId) {
  if (step === "upload") return 33;
  if (step === "jd") return 66;
  return 100;
}

function readStoredWorkflowState(): WorkflowState {
  if (typeof window === "undefined") return emptyWorkflowState;

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return emptyWorkflowState;

  try {
    return JSON.parse(raw) as WorkflowState;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return emptyWorkflowState;
  }
}
