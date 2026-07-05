# JobPilot AI Architecture

> Status: Draft v0.1  
> Owner: Staff Software Architect  
> Scope: system architecture only. No business implementation code.

## 1. Product Positioning

JobPilot AI is a multi-agent job search assistant that helps users manage resumes, discover suitable jobs, analyze job descriptions, optimize application materials, track applications, and prepare or respond to recruiter conversations.

The system must not be designed as an uncontrolled bot that bypasses job platform rules. Any external platform login, form submission, message sending, or irreversible application action requires explicit user authorization, audit logging, and rate limiting.

## 2. Architecture Principles

- Design first, implementation second.
- Human-in-the-loop for irreversible or reputation-sensitive actions.
- Agents are workflow participants, not privileged superusers.
- Domain services own business rules; agents call tools through controlled service APIs.
- All agent outputs that affect user-facing data must be structured, validated, persisted, and traceable.
- Browser automation is allowed only for user-authorized workflows and must respect target platform terms, robots policies, rate limits, and account safety.
- Long-running workflows must be resumable, observable, retryable, and idempotent.

## 3. Overall Architecture

```mermaid
flowchart LR
    U[User] --> FE[Next.js Web App]
    FE --> API[FastAPI Backend API]
    FE --> WS[Realtime Gateway<br/>SSE/WebSocket]

    API --> PG[(PostgreSQL)]
    API --> Redis[(Redis)]
    API --> Obj[(Object Storage)]
    API --> AgentSvc[Agent Orchestrator Service]

    AgentSvc --> LG[LangGraph Workflows]
    LG --> LLM[Model Providers<br/>OpenAI / Qwen / DeepSeek]
    LG --> Tools[Controlled Tool Layer]
    Tools --> API
    Tools --> Browser[Playwright Browser Worker]
    Browser --> External[Job Boards / Company ATS]

    AgentSvc --> Queue[Task Queue]
    Queue --> Workers[Agent Workers]
    Workers --> PG
    Workers --> Redis
```

### Frontend

- Web dashboard for profile, resume, job search, application pipeline, chat, and task monitoring.
- Uses server-rendered pages where possible and client components for interactive workflows.
- Shows agent state, approvals, failures, retries, and audit events.

### Backend

- FastAPI service exposes REST APIs and realtime task updates.
- Owns authentication, authorization, domain rules, persistence, uploads, task dispatch, and audit logs.
- Agents do not write directly to domain tables except through approved service interfaces.

### Database

- PostgreSQL is the source of truth for users, resumes, jobs, applications, conversations, agent tasks, audit logs, and workflow state references.
- Redis is used for queues, transient locks, rate limits, streaming events, and short-lived cache.
- Object storage stores resume files, generated documents, screenshots, and browser artifacts.

### AI Agent Layer

- LangGraph coordinates multi-step, stateful, resumable workflows.
- Each agent has bounded input, output schema, allowed tools, memory policy, and failure policy.
- Agent results are validated before persistence.

### Browser Automation

- Playwright workers perform controlled browsing tasks.
- Browser sessions are isolated per user/task.
- Credentials are never exposed to prompts.
- Submissions and messages require approval checkpoints.

## 4. Recommended Technology Stack

| Layer | Recommendation | Reason |
|---|---|---|
| Frontend | Next.js + React + TypeScript | Mature full-stack UI framework; App Router supports modern React patterns and server/client component separation. |
| UI | Tailwind CSS + shadcn/ui | Fast enterprise dashboard development with consistent, accessible components. |
| Backend API | FastAPI + Python | Strong fit for AI-heavy backend, type hints, OpenAPI generation, async support, and Python agent ecosystem. |
| Domain validation | Pydantic | Shared schema validation for APIs, tools, and structured agent outputs. |
| Database | PostgreSQL | Reliable relational source of truth; supports JSONB and indexing for semi-structured agent metadata. |
| Cache / Queue | Redis | Low-latency cache, rate limiting, locks, pub/sub, and stream-like task event patterns. |
| Agent orchestration | LangGraph | Designed for stateful agent workflows with durable execution, streaming, persistence, and human-in-the-loop patterns. |
| LLM providers | OpenAI primary, Qwen/DeepSeek optional | Primary provider for structured outputs and tool calling; secondary providers for cost or regional fallback. |
| Browser automation | Playwright | Cross-browser automation for Chromium/WebKit/Firefox and suitable for test and agent workflows. |
| Object storage | S3-compatible storage | Durable storage for resumes, generated documents, screenshots, and exported reports. |
| Observability | OpenTelemetry + structured logs + LangSmith-compatible traces | Required for debugging distributed agent workflows and replaying failures. |
| Deployment | Docker Compose for local/dev; managed containers for prod | Clear service boundaries and reproducible environments. |

Reference basis: [Next.js docs](https://nextjs.org/docs), [FastAPI docs](https://fastapi.tiangolo.com/), [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview), [LangGraph persistence](https://docs.langchain.com/oss/python/langgraph/persistence), [Playwright docs](https://playwright.dev/), [PostgreSQL JSONB docs](https://www.postgresql.org/docs/current/datatype-json.html), [Redis Streams docs](https://redis.io/docs/latest/develop/data-types/streams/), [Docker Compose docs](https://docs.docker.com/compose/), [OpenAI Structured Outputs docs](https://developers.openai.com/api/docs/guides/structured-outputs), [OpenAI Function Calling docs](https://developers.openai.com/api/docs/guides/function-calling).

## 5. Monorepo Directory Structure

```text
jobpilot-ai/
  apps/
    web/                         # Next.js frontend
    api/                         # FastAPI backend
    agent-worker/                # LangGraph workers and task runners
    browser-worker/              # Playwright automation workers
  packages/
    contracts/                   # OpenAPI-derived clients, shared DTO docs, JSON schemas
    config/                      # Shared lint, formatting, env schema docs
    prompts/                     # Versioned prompt templates and evaluation fixtures
    test-fixtures/               # Shared sample resumes, jobs, conversations
  services/
    identity/                    # Auth and account boundaries
    resume/                      # Resume domain
    job/                         # Job discovery and JD analysis domain
    application/                 # Application lifecycle domain
    conversation/                # Recruiter chat domain
    agent-task/                  # Agent task lifecycle and orchestration boundary
    notification/                # Email/in-app notifications
  infra/
    docker/
    nginx/
    migrations/
    observability/
    ci/
  docs/
    architecture.md
    adr/
    api/
    agents/
    deployment/
  tests/
    e2e/
    contract/
    evaluation/
```

Rule: application code may depend inward on `services/*` contracts, but domain services must not depend on frontend or agent implementation details.

## 6. Database ER Diagram

```mermaid
erDiagram
    users ||--o{ user_profiles : owns
    users ||--o{ resumes : owns
    users ||--o{ job_searches : configures
    users ||--o{ applications : owns
    users ||--o{ conversations : owns
    users ||--o{ agent_tasks : requests
    users ||--o{ memory_items : remembers
    users ||--o{ audit_logs : produces

    resumes ||--o{ resume_versions : has
    resumes ||--o{ application_documents : used_as
    resume_versions ||--o{ resume_optimizations : produces

    companies ||--o{ jobs : posts
    jobs ||--o{ job_analyses : analyzed_by
    jobs ||--o{ applications : receives
    job_searches ||--o{ jobs : discovers

    applications ||--o{ application_documents : contains
    applications ||--o{ application_events : tracks
    applications ||--o{ conversations : may_create
    applications ||--o{ browser_sessions : may_use

    conversations ||--o{ chat_messages : contains
    conversations ||--o{ agent_tasks : may_trigger

    agent_tasks ||--o{ agent_task_events : emits
    agent_tasks ||--o{ agent_artifacts : creates
    agent_tasks ||--o{ workflow_checkpoints : persists
    agent_tasks ||--o{ strategy_snapshots : records
    agent_tasks ||--o{ analytics_snapshots : records
    browser_sessions ||--o{ browser_artifacts : captures
    memory_items ||--o{ memory_events : changes
    memory_items ||--o{ memory_provenance : supported_by

    users {
      uuid id PK
      string email
      string password_hash
      string status
      datetime created_at
    }
    user_profiles {
      uuid id PK
      uuid user_id FK
      string full_name
      string target_roles
      string location_preference
      jsonb preferences
    }
    resumes {
      uuid id PK
      uuid user_id FK
      string title
      string source_file_url
      string status
    }
    resume_versions {
      uuid id PK
      uuid resume_id FK
      int version
      jsonb parsed_content
      string file_url
    }
    jobs {
      uuid id PK
      uuid company_id FK
      string title
      string source_url
      string location
      string status
      jsonb raw_payload
    }
    applications {
      uuid id PK
      uuid user_id FK
      uuid job_id FK
      string status
      int fit_score
      datetime submitted_at
    }
    conversations {
      uuid id PK
      uuid user_id FK
      uuid application_id FK
      string channel
      string status
    }
    agent_tasks {
      uuid id PK
      uuid user_id FK
      string task_type
      string status
      string approval_status
      jsonb input_payload
      jsonb output_payload
    }
    memory_items {
      uuid id PK
      uuid user_id FK
      string memory_type
      jsonb content
      float confidence
      string status
      datetime expires_at
    }
    strategy_snapshots {
      uuid id PK
      uuid user_id FK
      uuid agent_task_id FK
      jsonb strategy_plan
      datetime created_at
    }
    analytics_snapshots {
      uuid id PK
      uuid user_id FK
      uuid agent_task_id FK
      jsonb metrics
      jsonb recommendations
      datetime created_at
    }
```

### Core Tables

- `users`: account identity.
- `user_profiles`: job search preferences and personal profile.
- `resumes`, `resume_versions`: original and derived resume data.
- `companies`, `jobs`, `job_searches`: job discovery and source metadata.
- `job_analyses`: structured JD analysis, fit score, missing skills, risk flags.
- `applications`, `application_events`, `application_documents`: application lifecycle.
- `conversations`, `chat_messages`: recruiter or user-agent conversations.
- `agent_tasks`, `agent_task_events`, `workflow_checkpoints`: agent execution lifecycle.
- `memory_items`, `memory_events`, `memory_provenance`: long-term memory, change history, and evidence references.
- `strategy_snapshots`: Strategy Agent plans, decisions, and daily search constraints.
- `analytics_snapshots`: Analytics Agent metrics, diagnoses, and next-strategy recommendations.
- `browser_sessions`, `browser_artifacts`: browser automation evidence.
- `audit_logs`: compliance, approvals, and security-sensitive actions.

### Data Design Rules

- Use UUID primary keys.
- Use `created_at`, `updated_at`, `deleted_at` where applicable.
- Use enums for stable workflow states.
- Use JSONB only for semi-structured metadata, never as a replacement for core relational entities.
- Index foreign keys, status fields, `user_id`, and high-cardinality search fields.
- Store prompt versions and model metadata for reproducibility.

## 7. REST API Design Specification

### General Rules

- Base path: `/api/v1`.
- Authentication: Bearer JWT for user APIs; service tokens for internal worker APIs.
- Naming: plural resources, kebab-case paths, snake_case JSON fields.
- Pagination: `page`, `page_size`, `sort`, `order`.
- Filtering: explicit query params; avoid arbitrary SQL-like filters.
- Idempotency: required for task creation and application submission endpoints via `Idempotency-Key`.
- Error format:

```json
{
  "error": {
    "code": "APPLICATION_APPROVAL_REQUIRED",
    "message": "User approval is required before submission.",
    "request_id": "req_...",
    "details": {}
  }
}
```

### Resource APIs

| Domain | Endpoint Examples | Purpose |
|---|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh` | Identity lifecycle. |
| Profile | `GET /me`, `PATCH /me/profile` | User preferences and target roles. |
| Resumes | `POST /resumes`, `GET /resumes`, `GET /resumes/{id}`, `POST /resumes/{id}/versions` | Upload, parse, version resumes. |
| Jobs | `GET /jobs`, `POST /jobs/searches`, `GET /jobs/{id}`, `POST /jobs/{id}/analyze` | Discover and analyze jobs. |
| Applications | `POST /applications`, `GET /applications`, `PATCH /applications/{id}/status` | Track application lifecycle. |
| Documents | `POST /applications/{id}/documents` | Attach generated or uploaded documents. |
| Conversations | `GET /conversations`, `POST /conversations`, `POST /conversations/{id}/messages` | Chat and recruiter communication. |
| Agent Tasks | `POST /agent-tasks`, `GET /agent-tasks/{id}`, `POST /agent-tasks/{id}/approve`, `POST /agent-tasks/{id}/cancel` | Start, monitor, approve, cancel agent tasks. |
| Realtime | `GET /agent-tasks/{id}/events` | SSE stream of task status and logs. |
| Audit | `GET /audit-logs` | User-visible audit history. |

### API Ownership

- Frontend calls public user APIs only.
- Agent workers call internal tool APIs with scoped service identity.
- Browser workers cannot call persistence directly; they report artifacts through backend APIs.

## 8. LangGraph Agent Architecture

```mermaid
flowchart TD
    Start([Task Created]) --> Validate[Validate Input]
    Validate --> LoadContext[Load User / Resume / Job Context]
    LoadContext --> Plan[Planner Node]
    Plan --> Route{Task Type}

    Route --> Resume[Resume Agent]
    Route --> Hunt[Job Hunter Agent]
    Route --> Analyze[JD Analyzer]
    Route --> Optimize[Resume Optimizer]
    Route --> Chat[HR Chat Agent]
    Route --> Apply[Apply Agent]

    Resume --> Verify[Schema + Policy Validation]
    Hunt --> Verify
    Analyze --> Verify
    Optimize --> Verify
    Chat --> Verify
    Apply --> Approval{Approval Required?}

    Approval -->|Yes| Human[Human Approval Checkpoint]
    Approval -->|No| Verify
    Human --> Browser[Browser Automation Tool / Playwright Worker]
    Browser --> Verify

    Verify --> Persist[Persist Result + Artifacts]
    Persist --> Notify[Notify User]
    Notify --> End([Task Complete])
    Verify -->|Failed| Recover[Retry / Escalate / Cancel]
    Recover --> End
```

### State Model

Each workflow state contains:

- `task_id`, `user_id`, `workflow_type`, `status`.
- `input_payload`, `normalized_context`, `intermediate_results`.
- `messages`: bounded conversation or reasoning-safe trace references.
- `tool_calls`: sanitized tool call records.
- `approval_requests`: pending human decisions.
- `artifacts`: generated documents, screenshots, links.
- `errors`, `retry_count`, `next_action`.

### Persistence

- LangGraph checkpoints store resumable workflow state.
- Domain facts are persisted through backend services.
- Agent memory is scoped:
  - short-term: workflow state and checkpoint;
  - long-term: user preferences, resume facts, application history;
  - prohibited memory: raw credentials, hidden browser tokens, sensitive third-party session contents.

### Human-In-The-Loop Gates

Approval is mandatory for:

- external application submission;
- recruiter message sending;
- resume overwrite;
- use of browser automation on authenticated third-party sites;
- any action that changes user reputation or account state.

## 9. Agent Responsibilities

| Agent | Responsibility | Input | Output | Tools |
|---|---|---|---|---|
| Resume Agent | Parse, normalize, and structure resume content. | Resume file/version, user profile. | Structured resume JSON, extraction confidence, warnings. | File parser, OCR if needed, schema validator. |
| JD Analyzer | Analyze job description and match against user profile/resume. | Job record, resume version, preferences. | Fit score, requirements, gaps, keywords, risk flags. | Job repository, resume repository, LLM structured output. |
| Resume Optimizer | Produce targeted resume suggestions and generated variants. | Resume version, JD analysis, user constraints. | Optimization plan, revised sections, document artifact request. | Resume tools, document generator, policy validator. |
| Job Hunter Agent | Find and rank job opportunities. | Search preferences, sources, exclusions. | Candidate job list, source metadata, ranking rationale. | Search APIs, browser search tool, dedupe service. |
| Strategy Agent | Decide today's plan and whether each analyzed job is worth applying to. | JD analyses, memory, analytics, user constraints, quota. | Apply/watch/reject decisions, ranked strategy, optimization targets. | Metrics service, memory summary, company activity, duplicate clusters. |
| Apply Agent | Prepare and submit applications with approval. | Application draft, resume, answers, approved action. | Submitted application record or blocked reason. | Application service, Browser Automation Tool, approval gate. |
| HR Chat Agent | Draft recruiter responses and interview follow-ups. | Conversation history, application context, user tone. | Draft messages, suggested replies, risk flags. | Conversation service, LLM structured output. |
| Memory Agent | Curate user preferences and reusable facts. | User decisions, task outputs, corrections. | Updated memory candidates, confidence, provenance. | Profile service, memory store, audit service. |
| Analytics Agent | Analyze application outcomes and recommend next actions for the dashboard to display. | Applications, tasks, conversations, strategy history, response metrics. | Analytics snapshots, funnel diagnosis, next-day recommendations. | Analytics query service, metrics service, summarizer. |

Dashboard is not an Agent. Dashboard is the UI layer that displays task state, approvals, application progress, and Analytics Agent outputs.
Browser automation is not an Agent by default. It is a controlled Tool/Worker used by Job Hunter Agent and Apply Agent after policy and approval checks.
Scheduler is a service, not an Agent, unless a future design gives it an independent goal, reasoning, tools, state, and workflow responsibilities.

## 10. Agent Communication

Agents communicate through persisted task events, not direct in-memory coupling.

### Event Envelope

```json
{
  "event_id": "evt_...",
  "task_id": "task_...",
  "user_id": "user_...",
  "event_type": "agent.task.progress",
  "producer": "jd_analyzer",
  "payload": {},
  "created_at": "2026-07-01T00:00:00Z"
}
```

### Event Types

- `agent.task.created`
- `agent.task.started`
- `agent.tool.requested`
- `agent.tool.completed`
- `agent.approval.requested`
- `agent.approval.granted`
- `agent.artifact.created`
- `agent.task.completed`
- `agent.task.failed`

## 11. Development Phases

### Sprint 0: Architecture and Foundations

- Finalize architecture, ADRs, data model, API contracts, agent boundaries.
- Set up monorepo, CI, formatting, linting, Docker skeleton.

### Sprint 1: Identity, Resume, and Profile

- User auth, profile, resume upload, resume parsing task lifecycle.
- MVP dashboard shell and task events.

### Sprint 2: Job Discovery and JD Analysis

- Job search records, JD ingestion, fit scoring, job list UI.
- JD Analyzer evaluation fixtures.

### Sprint 3: Resume Optimization

- Targeted resume suggestions, generated resume versions, approval workflow.
- Document artifacts and version comparison.

### Sprint 4: Application Pipeline

- Application tracker, statuses, events, manual application records.
- Human approval model for submission preparation.

### Sprint 5: Browser Automation Pilot

- Playwright worker, browser session artifacts, controlled extraction.
- No default auto-submit; approval-gated form filling only.

### Sprint 6: HR Chat and Follow-Up

- Conversation tracking, draft replies, follow-up reminders.
- Human approval for outbound messages.

### Sprint 7: Observability, Evaluation, and Hardening

- Agent traces, replay, eval datasets, security review, rate limiting.
- Production readiness checklist.

## 12. Docker Deployment Architecture

```mermaid
flowchart TB
    subgraph DockerNetwork[Docker Compose Network]
      Nginx[Nginx Reverse Proxy]
      Web[web: Next.js]
      API[api: FastAPI]
      Agent[agent-worker: LangGraph]
      Browser[browser-worker: Playwright]
      PG[(postgres)]
      Redis[(redis)]
      Minio[(object-storage / minio)]
      Obs[otel-collector / logs]
    end

    Nginx --> Web
    Nginx --> API
    API --> PG
    API --> Redis
    API --> Minio
    Agent --> API
    Agent --> Redis
    Browser --> API
    Browser --> Redis
    API --> Obs
    Agent --> Obs
    Browser --> Obs
```

### Environments

- Local: Docker Compose with Postgres, Redis, MinIO, API, workers, web.
- Staging: production-like managed database and isolated test accounts.
- Production: managed Postgres, managed Redis, object storage, separated web/API/worker services, centralized observability.

### Secrets

- `.env.example` documents names only.
- Real secrets live in secret manager or deployment platform.
- Browser credentials are stored encrypted and never passed into LLM context.

## 13. Git Branch Strategy

- `main`: production-ready, protected.
- `develop`: integration branch for accepted work.
- `feature/<area>-<short-name>`: feature branches.
- `fix/<area>-<short-name>`: bug fixes.
- `docs/<topic>`: architecture and documentation changes.
- `release/<version>`: release stabilization.

Rules:

- Pull requests require review, CI pass, and linked issue/design reference.
- Database migrations require rollback notes.
- Agent behavior changes require prompt versioning and evaluation notes.
- No direct commits to `main`.

## 14. Coding Style and Project Standards

### General

- Keep modules small, cohesive, and independently testable.
- Use typed schemas at every boundary.
- Prefer explicit contracts over implicit prompt behavior.
- Do not let agents bypass domain services.
- Every long-running task must have status, retry policy, timeout, and audit trail.

### Backend

- Clean Architecture: API -> Application Service -> Domain -> Repository -> Infrastructure.
- API routes only validate transport concerns.
- Services own use cases.
- Repositories own persistence.
- Domain models own invariants.

### Frontend

- Dashboard-first product, not marketing-first site.
- Server components for data-heavy pages; client components for interactions.
- Every async workflow needs loading, empty, error, retry, and permission states.

### Agents

- Prompts are versioned.
- Tool calls are allowlisted.
- Outputs are structured and schema-validated.
- Sensitive data is redacted from traces.
- Human approval is mandatory for external side effects.

### Testing

- Unit tests for domain rules.
- Contract tests for API schemas.
- Integration tests for task lifecycle.
- Playwright E2E for key user flows.
- Agent evaluations for normal, failure, and adversarial cases.

## 15. MVP / V2 / V3 Scope

### MVP

- User auth and profile.
- Resume upload, parsing, and versioning.
- Job creation/import and JD analysis.
- Fit score and gap analysis.
- Resume optimization suggestions.
- Manual application tracker.
- Agent task lifecycle with realtime status.
- Human approval framework.
- Basic dashboard.

### V2

- Automated job discovery from approved sources.
- Browser-assisted job detail extraction.
- Generated targeted resume variants.
- HR chat draft assistant.
- Follow-up reminders.
- Agent evaluation dashboard.
- Advanced analytics for funnel, response rate, and role fit.

### V3

- Approval-gated assisted application form filling.
- Multi-source job board integrations.
- Calendar integration and interview prep workflows.
- Team or coach workspace.
- Advanced memory personalization.
- Cost-aware model routing.
- Enterprise compliance controls and data retention policies.

### Explicitly Out of MVP

- Fully autonomous applications without approval.
- Circumventing CAPTCHA, anti-bot systems, or platform restrictions.
- Mass spam applications.
- Storing raw third-party credentials in prompts, logs, or agent memory.
- Unreviewed outbound recruiter messages.

## 16. Key Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Platform ToS violation | Approval gates, source allowlist, rate limiting, legal review. |
| Hallucinated resume content | Resume fact grounding, diff review, user approval. |
| Bad application submissions | Dry-run mode, approval checkpoint, screenshots, audit logs. |
| Prompt injection from job pages | Treat external content as untrusted, tool allowlists, policy validators. |
| Credential leakage | Secret vault, redaction, no credentials in prompts. |
| Agent failure opacity | Structured task events, traces, checkpoints, artifacts. |
| Over-complex MVP | Keep MVP to assisted workflows and manual tracking; delay auto-submit. |

## 17. Architecture Decision Summary

- Use FastAPI rather than Node backend because Python is the native ecosystem for LangGraph, model SDKs, document parsing, and AI evaluation.
- Use Next.js rather than a pure SPA because authenticated dashboards benefit from server rendering, routing conventions, and production deployment maturity.
- Use PostgreSQL as source of truth rather than a document database because application tracking and auditability are relational.
- Use Redis for queues and transient coordination, not as authoritative storage.
- Use LangGraph rather than ad hoc agent loops because workflows need durable state, human checkpoints, streaming, and recovery.
- Use Playwright as a controlled worker dependency, not as a hidden agent capability.

## 18. Acceptance Criteria for Architecture Baseline

- Directory structure defines clear ownership boundaries.
- Database model covers users, resumes, jobs, applications, conversations, agent tasks, and browser artifacts.
- API conventions are explicit and versioned.
- Agent responsibilities are bounded with inputs, outputs, tools, and approval gates.
- LangGraph workflow supports persistence, retries, observability, and human-in-the-loop.
- MVP excludes unsafe full automation.
- Deployment model separates web, API, agent worker, browser worker, database, cache, and object storage.
