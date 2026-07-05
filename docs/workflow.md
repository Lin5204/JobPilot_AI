# JobPilot AI Workflow Design

> Version: v1.1  
> Status: Draft  
> Scope: LangGraph workflow design for resume ingestion, memory, job discovery, JD analysis, strategy, resume optimization, application, HR communication, analytics, approvals, and failure recovery.

## 1. Workflow Principles

JobPilot AI workflows are not linear scripts. They are stateful LangGraph workflows coordinated by Supervisor Agent and Planner Agent.

Core principles:

- Strategy comes before execution.
- Memory is updated throughout the workflow.
- Analytics participates in the workflow and feeds the next Strategy cycle.
- Dashboard is UI only.
- Browser automation is a controlled worker/tool, not an Agent.
- Every external side effect requires approval.
- Every Agent node must read state, produce structured output, emit events, and checkpoint.

## 2. Canonical Main Workflow

```text
User Upload Resume
-> Supervisor Agent
-> Planner Agent
-> Resume Agent
-> Memory Agent
-> Job Hunter Agent
-> JD Analyzer
-> Strategy Agent
-> Worth Applying?
-> Resume Optimizer
-> Memory Agent
-> Apply Agent
-> HR Chat Agent
-> Memory Agent
-> Analytics Agent
-> Dashboard UI
```

```mermaid
flowchart TD
    Start([User Upload / User Goal]) --> Supervisor[Supervisor Agent]
    Supervisor --> Safe{Safe and Supported?}
    Safe -->|No| Reject[Reject / Explain / Audit]
    Safe -->|Yes| Planner[Planner Agent]

    Planner --> Resume[Resume Agent]
    Resume --> MemoryA[Memory Agent<br/>Resume Memory Update]
    MemoryA --> Hunter[Job Hunter Agent]
    Hunter --> JD[JD Analyzer]
    JD --> Strategy[Strategy Agent]
    Strategy --> Worth{Worth Applying?}

    Worth -->|Reject| Archive[Archive with Reason]
    Worth -->|Watch| Watch[Watchlist / Reminder]
    Worth -->|Apply| Optimizer[Resume Optimizer]

    Optimizer --> ResumeApproval{Approve Resume Variant?}
    ResumeApproval -->|No| Archive
    ResumeApproval -->|Yes| MemoryB[Memory Agent<br/>Optimization Learning]
    MemoryB --> Apply[Apply Agent]

    Apply --> ApplyApproval{Approve Application?}
    ApplyApproval -->|No| Draft[Save Draft]
    ApplyApproval -->|Yes| BrowserApproval{Browser Login / Submit Approval?}
    BrowserApproval -->|No| Manual[Manual Instructions]
    BrowserApproval -->|Yes| Browser[Browser Worker]

    Browser --> ApplyResult[Application Result]
    Manual --> ApplyResult
    Draft --> ApplyResult

    ApplyResult --> HR[HR Chat Agent]
    HR --> MessageApproval{Approve HR Message?}
    MessageApproval -->|No| SaveMessageDraft[Save Message Draft]
    MessageApproval -->|Yes| SendMessage[Send / User Sends]

    SaveMessageDraft --> MemoryC[Memory Agent<br/>Conversation + Application Memory]
    SendMessage --> MemoryC
    MemoryC --> Analytics[Analytics Agent]
    Analytics --> StrategyMemory[Strategy Memory Update Proposal]
    StrategyMemory --> MemoryD[Memory Agent]
    MemoryD --> Dashboard[Dashboard UI]
```

## 3. Daily Strategy Workflow

The daily workflow starts with thinking, not crawling.

Strategy Agent must answer:

- What should we apply to today?
- Why those jobs?
- Which roles have the highest response rate?
- Which companies are recently active?
- Which postings are duplicates?
- Which JDs deserve resume optimization?
- Which sources should be reduced or expanded?
- What is today's application quota?
- What should change tomorrow?

```text
Scheduler Service / User Trigger
-> Supervisor Agent
-> Planner Agent
-> Memory Agent
-> Analytics Agent
-> Strategy Agent
-> Today's Plan
-> Job Hunter Agent
-> JD Analyzer
-> Strategy Agent
-> Resume Optimizer
-> Apply Agent
```

```mermaid
flowchart TD
    Trigger[Scheduler Service / User Trigger] --> Supervisor[Supervisor Agent]
    Supervisor --> Planner[Planner Agent]
    Planner --> Memory[Memory Agent<br/>Load Context]
    Memory --> Analytics[Analytics Agent<br/>Recent Outcomes]
    Analytics --> StrategyPre[Strategy Agent<br/>Pre-Search Plan]

    StrategyPre --> Today[Today Plan]
    Today --> Hunter[Job Hunter Agent]
    Hunter --> JD[JD Analyzer]
    JD --> StrategyPost[Strategy Agent<br/>Post-JD Decisions]

    StrategyPost --> Decision{Apply / Watch / Reject}
    Decision -->|Reject| Reject[Archive Reason]
    Decision -->|Watch| Watch[Watchlist]
    Decision -->|Apply| Optimizer[Resume Optimizer]
    Optimizer --> Apply[Apply Agent]
    Apply --> MemoryUpdate[Memory Agent]
    MemoryUpdate --> AnalyticsEnd[Analytics Agent]
    AnalyticsEnd --> Dashboard[Dashboard UI]
```

## 4. Shared Workflow State

```python
class WorkflowState(TypedDict):
    task_id: str
    user_id: str
    workflow_id: str
    workflow_type: str
    trigger_type: str
    current_phase: str
    status: str

    user_goal: dict
    constraints: dict
    candidate_profile: dict
    memory_context: dict

    search_strategy: dict
    candidate_jobs: list[dict]
    duplicate_job_clusters: list[dict]
    jd_analysis_results: list[dict]

    strategy_plan: dict
    selected_jobs: list[dict]
    rejected_jobs: list[dict]
    watched_jobs: list[dict]

    optimization_plan: dict
    optimized_resume_versions: list[dict]
    application_drafts: list[dict]
    application_results: list[dict]

    conversation_context: dict
    analytics_snapshot: dict
    next_strategy_recommendations: dict

    approval_requests: list[dict]
    approval_results: list[dict]
    memory_update_candidates: list[dict]
    tool_calls: list[dict]
    artifacts: list[dict]
    errors: list[dict]
    retry_counts: dict
    audit_refs: list[str]
```

State rules:

- Nodes return updated state; they do not mutate unrelated fields.
- Every node emits an event and checkpoint.
- Memory candidates are committed only by Memory Agent.
- Approval nodes pause the graph and resume from checkpoint.

## 5. LangGraph Node Map

| Node | Calls | Input State | Output State |
|---|---|---|---|
| `supervisor_node` | Supervisor Agent | trigger, user goal, policy | workflow type, approval policy, audit refs |
| `planner_node` | Planner Agent | workflow type, memory summary, user goal | task graph, selected Agents |
| `resume_node` | Resume Agent | resume file/version | candidate profile, resume artifacts, memory candidates |
| `memory_node` | Memory Agent | memory candidates, evidence refs | memory context, committed memory refs |
| `job_hunter_node` | Job Hunter Agent | search strategy, memory context | candidate jobs, duplicate clusters |
| `jd_analyzer_node` | JD Analyzer | candidate jobs, candidate profile | JD analysis results |
| `strategy_node` | Strategy Agent | memory, analytics, JD analysis | strategy plan, selected/watch/reject jobs |
| `resume_optimizer_node` | Resume Optimizer | selected jobs, JD analysis, resume | optimized resume variants, diff artifacts |
| `resume_approval_node` | Supervisor approval gate | resume diff | approval result |
| `apply_node` | Apply Agent | selected job, approved resume | application draft/result |
| `application_approval_node` | Supervisor approval gate | application draft | approval result |
| `browser_approval_node` | Supervisor approval gate | browser action request | approval result |
| `browser_worker_node` | Browser Worker | approved browser action | screenshots, browser result |
| `hr_chat_node` | HR Chat Agent | application/conversation context | message draft, risk flags |
| `message_approval_node` | Supervisor approval gate | HR draft | approval result |
| `analytics_node` | Analytics Agent | application, conversation, strategy history | analytics snapshot, next recommendations |
| `dashboard_projection_node` | Backend projection, not Agent | workflow state | UI-readable projection |

## 6. Strategy Decision Router

After JD Analyzer, Strategy Agent is the only owner of the apply/watch/reject decision.

```text
JD Analyzer
-> Strategy Agent
-> decision: apply | watch | reject
```

Decision factors:

- match score and hard requirement gaps;
- role, city, salary, seniority, and remote fit;
- company and recruiter activity;
- duplicate posting signals;
- historical response rate for similar jobs;
- resume optimization cost;
- daily quota;
- user preferences and rejection memory;
- source/platform risk.

Output schema:

```json
{
  "job_id": "job_...",
  "decision": "apply",
  "priority": 1,
  "reasons": [],
  "estimated_response_band": "medium",
  "optimization_required": true,
  "optimization_focus": [],
  "risks": [],
  "memory_signals_used": []
}
```

## 7. Approval Nodes

Approval nodes are graph interrupts. The workflow must pause until user action arrives.

| Approval Node | Required Before | Denied Behavior |
|---|---|---|
| `resume_approval_node` | optimized resume is used in application | save variant as rejected or draft |
| `application_approval_node` | application is submitted | save application draft only |
| `browser_approval_node` | authenticated browser login, form fill, or submit | show manual instructions |
| `message_approval_node` | HR message is sent | save message draft only |

Approval request schema:

```json
{
  "approval_id": "approval_...",
  "task_id": "task_...",
  "requested_by": "apply_agent",
  "approval_type": "application_submission",
  "summary": "",
  "artifact_refs": [],
  "options": ["approve", "reject", "edit"],
  "status": "pending",
  "expires_at": "2026-07-01T00:00:00Z"
}
```

## 8. Memory Update Points

```mermaid
flowchart TD
    Resume[Resume Agent] --> M1[Memory Agent<br/>Resume Memory]
    Strategy[Strategy Agent] --> M2[Memory Agent<br/>Decision History]
    Optimizer[Resume Optimizer Approved] --> M3[Memory Agent<br/>Optimization Learning]
    Apply[Apply Agent Result] --> M4[Memory Agent<br/>Application Memory]
    HR[HR Chat Agent] --> M5[Memory Agent<br/>Conversation Memory]
    Analytics[Analytics Agent] --> M6[Memory Agent<br/>Strategy Memory]
```

Memory write rules:

- Resume Agent proposes resume facts; Memory Agent commits verified items.
- Strategy decisions are saved as decision history first, not permanent preference.
- Accepted resume optimizations can update preference or strategy memory.
- Application outcomes update Application Memory.
- HR conversations are summarized before storage.
- Analytics recommendations update Strategy Memory only through Memory Agent.

## 9. Failure and Retry Strategy

| Failure | Retry | Handling |
|---|---:|---|
| LLM transient failure | Yes | exponential backoff, max 3 |
| Tool timeout | Yes | retry max 2, then node failure |
| Schema validation error | Yes | repair once, then fail node |
| Resume parse failure | Yes | retry OCR/extraction, then request user upload |
| Prompt injection detected in JD | No | quarantine JD and reject job |
| CAPTCHA or bot challenge | No | pause and ask user/manual mode |
| Missing application field | No | ask user and pause |
| User rejects approval | No | save draft/reject/watch according to node |
| External rate limit | Yes | reschedule workflow |
| Memory conflict | No | request confirmation or keep old memory |
| Submission uncertainty | No | mark `needs_manual_verification` |

Error schema:

```json
{
  "node": "apply_node",
  "agent": "Apply Agent",
  "error_type": "submission_uncertain",
  "retryable": false,
  "user_visible_message": "",
  "technical_message": "",
  "artifact_refs": [],
  "next_action": "manual_verification"
}
```

## 10. Event Stream

Every workflow emits structured events:

```text
workflow.started
workflow.planned
agent.node.started
agent.node.completed
agent.node.failed
approval.requested
approval.resolved
memory.candidate.created
memory.item.committed
artifact.created
workflow.completed
workflow.failed
```

Dashboard subscribes to events and projections. Dashboard does not run Agent logic.

## 11. Browser Worker Rules

Browser Worker is a controlled tool/worker.

Allowed:

- extract public job content;
- fill user-approved fields;
- upload approved resume files;
- capture screenshots;
- report status.

Forbidden:

- decide what to apply to;
- bypass CAPTCHA or anti-bot controls;
- submit without approval;
- expose credentials to LLM context;
- continue when submission result is uncertain.

## 12. Dashboard Projection

Dashboard displays:

- active workflow state;
- pending approvals;
- today's Strategy plan;
- candidate jobs and decisions;
- optimized resume variants;
- application statuses;
- HR drafts;
- Analytics snapshots and recommendations.

Dashboard never:

- calls LLMs directly;
- writes Memory directly;
- decides application strategy;
- submits applications;
- sends HR messages.

## 13. End-to-End Acceptance Criteria

- Main workflow includes Supervisor, Planner, Resume, Memory, Job Hunter, JD Analyzer, Strategy, Resume Optimizer, Apply, HR Chat, Analytics, and Dashboard UI.
- Daily strategy workflow starts with Memory + Analytics + Strategy before Job Hunter.
- Opportunity discovery is not present as an independent Agent node.
- Analytics Agent is part of the workflow and feeds Strategy Agent for the next cycle.
- Memory Agent appears after resume parsing, optimization approval, application events, HR chat, and Analytics.
- Application submission, browser actions, resume variants, and HR messages all require approval gates.
- Browser is documented only as Worker/Tool.
- Dashboard is documented only as UI.
