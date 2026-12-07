<div align="center">

<img width="100%" src="https://img.shields.io/badge/-%20-6366f1?style=flat-square" height="4"/>

# BriefReady

### AI-Powered Requirement Intelligence & Project Scope Engineering Platform

<h3>Extract → Validate → Clarify → Estimate → Simulate → Deliver</h3>

Turns a vague client message into a validated, execution-ready project specification — before a single line of code is written.

<br/>

[![Status](https://img.shields.io/badge/STATUS-ACTIVE_DEVELOPMENT-2ea44f?style=for-the-badge&labelColor=0d1117)](#)
[![License](https://img.shields.io/badge/LICENSE-MIT-6366f1?style=for-the-badge&labelColor=0d1117)](LICENSE)
[![Category](https://img.shields.io/badge/CATEGORY-REQUIREMENT_ENGINEERING-a855f7?style=for-the-badge&labelColor=0d1117)](#)

<br/>

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_%2F_GPT-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

<img width="100%" src="https://img.shields.io/badge/-%20-6366f1?style=flat-square" height="4"/>

</div>

<br/>

<table align="center">
<tr>
<td align="center" width="20%"><h3>10</h3><sub>INTELLIGENCE CAPABILITIES</sub></td>
<td align="center" width="20%"><h3>3</h3><sub>CONFIRMED / UNCLEAR / MISSING</sub></td>
<td align="center" width="20%"><h3>3</h3><sub>INTAKE METHODS</sub></td>
<td align="center" width="20%"><h3>1</h3><sub>SHARED PROJECT WORKSPACE</sub></td>
</tr>
</table>

<br/>

> BriefReady doesn't fill gaps with assumptions. It separates what a client actually confirmed from what is unclear or missing — so a requirement never becomes a commitment without evidence.

<br/>

## Table of Contents

`01` [The Problem](#01--the-problem) · `02` [Core Idea](#02--core-idea--evidence-based-requirements) · `03` [End-to-End Workflow](#03--end-to-end-workflow) · `04` [System Architecture](#04--system-architecture) · `05` [Technology Stack](#05--technology-stack)

`06` [Client Input System](#06--client-input-system) · `07` [Requirement Intelligence Engine](#07--requirement-intelligence-engine) · `08` [Clarification & Project Brief](#08--clarification--project-brief) · `09` [Scope Change Radar](#09--scope-change-radar) · `10` [Effort & Cost Estimator](#10--effort--cost-estimator)

`11` [Conflict Detector & What-If Simulator](#11--conflict-detector--what-if-simulator) · `12` [Requirement-to-Test Intelligence](#12--requirement-to-test-intelligence) · `13` [Data Model & Reliability Rules](#13--data-model--reliability-rules) · `14` [Security & Responsible AI](#14--security--responsible-ai) · `15` [Project Structure](#15--project-structure)

`16` [API Design](#16--api-design) · `17` [Workspace & Export Centre](#17--workspace--export-centre) · `18` [Key User Journeys](#18--key-user-journeys) · `19` [Why This Is Different](#19--why-this-is-different) · `20` [Roadmap & Getting Started](#20--roadmap--getting-started)

<br/>

## 01 — The Problem

Clients describe projects informally — over WhatsApp, email, or a five-minute call — and developers are left to guess the rest.

<table>
<tr>
<td width="50%" valign="top">

**Today — assumption-driven scoping**

```mermaid
flowchart TD
    A["Build a modern e-commerce<br/>site quickly"] --> B[Developer Guesses Details]
    B --> C[Silent Assumptions]
    C --> D[Scope Creep & Rework]
    D --> E[Disputes & Delays]
    style A fill:#450a0a,stroke:#ef4444,color:#fecaca
    style B fill:#450a0a,stroke:#ef4444,color:#fecaca
    style C fill:#451a03,stroke:#f59e0b,color:#fed7aa
    style D fill:#451a03,stroke:#f59e0b,color:#fed7aa
    style E fill:#451a03,stroke:#f59e0b,color:#fed7aa
```

</td>
<td width="50%" valign="top">

**BriefReady — evidence-based scoping**

```mermaid
flowchart TD
    A[Client Request] --> B[Extract & Classify]
    B --> C[Confirmed / Unclear / Missing]
    C --> D[Targeted Clarification]
    D --> E[Validated Project Brief]
    style A fill:#1e1b4b,stroke:#818cf8,color:#e0e7ff
    style B fill:#1e1b4b,stroke:#818cf8,color:#e0e7ff
    style C fill:#312e81,stroke:#a78bfa,color:#ede9fe
    style D fill:#4c1d95,stroke:#c084fc,color:#f3e8ff
    style E fill:#052e16,stroke:#22c55e,color:#bbf7d0
```

</td>
</tr>
</table>

> Traditional AI tools ask **"What can I write to fill this gap?"**
> BriefReady asks — **"What did the client actually confirm, what's ambiguous, what's missing entirely, and what must be asked before work begins?"**

<br/>

## 02 — Core Idea · Evidence-Based Requirements

```mermaid
flowchart LR
    A(("Extract")) --> B(("Validate")) --> C(("Clarify")) --> D(("Estimate")) --> E(("Simulate")) --> F(("Deliver"))
    classDef loop fill:#1e1b4b,stroke:#818cf8,color:#e0e7ff,stroke-width:2px
    class A,B,C,D,E,F loop
```

Every requirement is traced back to the exact client statement that produced it. Nothing is confirmed without evidence.

| Classification | Meaning |
|:--|:--|
| **Confirmed** | Clearly stated by the client, with a direct source quote |
| **Unclear** | Mentioned, but too vague to act on (e.g. "modern," "fast," "secure") |
| **Missing** | Essential, but never provided at all |

<br/>

## 03 — End-to-End Workflow

```mermaid
flowchart TD
    A[Project Creation] --> B[Requirement Submission] --> C[AI Requirement Analysis]
    C --> D[Classification: Confirmed / Unclear / Missing] --> E[Ambiguity & Gap Analysis]
    E --> F[Clarification Questions] --> G[Client Answers Validated]
    G --> H[Advanced Intelligence: Scope, Cost, Conflicts, Simulation]
    H --> I[Project Brief Compilation] --> J[Test Case Generation] --> K[Export]

    classDef intake fill:#082f49,stroke:#0ea5e9,color:#e0f2fe
    classDef ai fill:#3b0764,stroke:#c084fc,color:#f3e8ff
    classDef action fill:#052e16,stroke:#22c55e,color:#dcfce7
    class A,B intake
    class C,D,E,F,G,H ai
    class I,J,K action
```

<br/>

## 04 — System Architecture

```mermaid
flowchart TB
    subgraph L1["Frontend"]
        A1["Next.js · TypeScript · Tailwind CSS · Shadcn/UI · TipTap"]
    end
    subgraph L2["API Layer"]
        B1["FastAPI · Pydantic · REST"]
    end
    subgraph L3["AI Layer"]
        C1["GPT / Gemini · NLP Extraction · Structured JSON Output"]
    end
    subgraph L4["Validation Engine"]
        D1["Deterministic Rules · Evidence Linking · Classification"]
    end
    subgraph L5["Document Processing"]
        E1["PDF · DOCX · TXT Extraction"]
    end
    subgraph L6["Data Layer"]
        F1["PostgreSQL · SQLAlchemy"]
    end
    subgraph L7["Application Layer"]
        G1["Dashboard · Projects · Requirement Intelligence · Briefs · Export"]
    end

    A1 --> B1 --> C1 --> D1
    E1 --> C1
    D1 --> F1
    F1 --> G1
    B1 --> G1

    style L1 fill:#0c1e3e,stroke:#38bdf8,color:#e2e8f0
    style L2 fill:#1c1a3e,stroke:#818cf8,color:#e2e8f0
    style L3 fill:#3b0764,stroke:#c084fc,color:#f3e8ff
    style L4 fill:#4c1d95,stroke:#e879f9,color:#fdf4ff
    style L5 fill:#3b1d0f,stroke:#fb923c,color:#ffedd5
    style L6 fill:#083344,stroke:#22d3ee,color:#cffafe
    style L7 fill:#1a2e1a,stroke:#22c55e,color:#dcfce7
```

AI handles language understanding; a separate **deterministic validation engine** enforces requirement integrity — an AI suggestion never silently becomes a confirmed requirement.

<br/>

## 05 — Technology Stack

<table>
<tr><th>Layer</th><th>Stack</th><th>Purpose</th></tr>
<tr><td><b>Frontend</b></td><td><img src="https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white"/> <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white"/> <img src="https://img.shields.io/badge/TailwindCSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white"/></td><td>Enterprise SaaS workspace</td></tr>
<tr><td><b>UI Kit</b></td><td>Shadcn/UI · Lucide Icons · TipTap</td><td>Editable project brief editor</td></tr>
<tr><td><b>Backend</b></td><td><img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white"/> Pydantic</td><td>REST APIs & schema validation</td></tr>
<tr><td><b>AI</b></td><td><img src="https://img.shields.io/badge/Gemini_%2F_GPT-8E75B2?style=flat-square&logo=googlegemini&logoColor=white"/></td><td>NLP extraction, structured JSON output</td></tr>
<tr><td><b>Database</b></td><td><img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white"/> SQLAlchemy</td><td>Projects, requirements, evidence, history</td></tr>
<tr><td><b>Document Processing</b></td><td>PDF · DOCX · TXT extraction</td><td>Requirement intake from uploads</td></tr>
<tr><td><b>Infra</b></td><td><img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white"/> <img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white"/></td><td>Containerization & CI/CD</td></tr>
</table>

<br/>

## 06 — Client Input System

```mermaid
flowchart LR
    A[Detailed Project Form] --> D[Requirement Intelligence Pipeline]
    B[Natural Language Input] --> D
    C[Document Upload · PDF / DOCX / TXT] --> D
    classDef in fill:#082f49,stroke:#0ea5e9,color:#e0f2fe
    class A,B,C,D in
```

Three intake methods, one pipeline — a 20-field structured form, a plain-language project editor for non-technical clients, and drag-and-drop document upload with real extraction, not just file storage.

<br/>

## 07 — Requirement Intelligence Engine

```mermaid
flowchart TD
    A[Client Statement] --> B[Smart Requirement Extraction]
    B --> C[Ambiguity Detector]
    B --> D[Missing Information Detector]
    C --> E["Unclear: 'modern', 'fast', 'secure', 'ASAP'"]
    D --> F["Missing: auth, payments, admin flows, acceptance criteria"]
    classDef r fill:#3b0764,stroke:#c084fc,color:#f3e8ff
    class A,B,C,D,E,F r
```

Every extracted requirement links back to its exact source sentence. The Ambiguity Detector flags vague language and explains *why* it's unclear; the Missing Information Detector checks against essential categories — authentication, payment gateways, database needs, content ownership — the client never mentioned.

<br/>

## 08 — Clarification & Project Brief

```
CLARIFICATION QUESTIONS — Priority: HIGH

1. Which payment gateway should be integrated?
2. Is an admin dashboard required for managing orders?
3. Who will provide product content and images?
```

Questions are auto-generated, prioritized High / Medium / Low, and editable before sharing with the client. Confirmed answers flow directly into the **Project Brief** — a structured, editable document with objectives, requirements, deliverables, constraints, and acceptance criteria. Anything unresolved stays visibly marked **To Be Confirmed**.

<br/>

## 09 — Scope Change Radar

```mermaid
flowchart LR
    A[Original Requirements] --> R{{Scope Change Radar}}
    B[Updated Client Request] --> R
    R --> C[Added Features]
    R --> D[Removed Features]
    R --> E[Modified Requirements]
    R --> F[Time & Cost Impact]
    classDef s fill:#1e1b4b,stroke:#818cf8,color:#e0e7ff
    classDef o fill:#450a0a,stroke:#ef4444,color:#fee2e2
    class A,B,R s
    class C,D,E,F o
```

Every revised request is diffed against the original baseline — so scope creep is visible the moment it happens, not discovered at delivery.

<br/>

## 10 — Effort & Cost Estimator

```
PROJECT ESTIMATE

Complexity:        Moderate–High
Development Time:  6–8 Weeks
Team Requirement:  2 Developers + 1 Designer
Estimated Cost:    ₹4.2L – ₹5.8L   (ESTIMATE, NOT A COMMITMENT)
```

Estimates are generated from confirmed requirements only, and are always visually and structurally separated from confirmed commitments.

<br/>

## 11 — Conflict Detector & What-If Simulator

**Conflict Detector** — surfaces contradictions the client may not have noticed:

```
⚠ REQUIREMENT CONFLICT DETECTED

"App must work completely offline"
          vs.
"Requires real-time online synchronization"

Suggested Resolution: Define offline-first sync behavior.
```

**What-If Simulator** — test a feature change before committing to it:

```mermaid
flowchart LR
    A["Add: Multi-Vendor Support"] --> S(("Simulate"))
    S --> B["Baseline · 6 Weeks, ₹4.2L"]
    S --> C["Scenario · 9 Weeks, ₹6.1L"]
    style A fill:#1e1b4b,stroke:#818cf8,color:#e0e7ff
    style S fill:#4c1d95,stroke:#e879f9,color:#fdf4ff
    style B fill:#052e16,stroke:#22c55e,color:#dcfce7
    style C fill:#450a0a,stroke:#ef4444,color:#fee2e2
```

<br/>

## 12 — Requirement-to-Test Intelligence

```mermaid
flowchart LR
    A[Confirmed Requirement] --> B[Requirement ID] --> C[Test Case ID] --> D[Expected Result] --> E[Pass / Fail Status]
    classDef t fill:#082f49,stroke:#0ea5e9,color:#e0f2fe
    class A,B,C,D,E t
```

```
REQ-014  Customer can filter restaurants by cuisine type
TC-014   Apply "Italian" filter → only Italian restaurants shown
Status:  Pending
```

Every test case traces back through its requirement to the original client statement — a complete, auditable chain from conversation to code.

<br/>

## 13 — Data Model & Reliability Rules

```mermaid
erDiagram
    CLIENTS ||--o{ PROJECTS : requests
    PROJECTS ||--o{ CLIENT_REQUESTS : contains
    PROJECTS ||--o{ REQUIREMENTS : extracts
    REQUIREMENTS ||--o{ EVIDENCE : cites
    REQUIREMENTS ||--o{ CLARIFICATION_QUESTIONS : generates
    CLARIFICATION_QUESTIONS ||--o{ CLIENT_RESPONSES : answered_by
    PROJECTS ||--o{ PROJECT_BRIEFS : compiles
    REQUIREMENTS ||--o{ TEST_CASES : produces
```

**Reliability rules, enforced by code, not convention:**
- Every confirmed requirement must carry supporting evidence
- AI suggestions never auto-promote to confirmed status
- Missing stays missing; unclear stays unresolved until clarified
- Estimates are never rendered as commitments
- Every project preserves its original baseline and full history

<br/>

## 14 — Security & Responsible AI

- Role-scoped access — users only see projects they're authorized on
- API keys never exposed to the frontend
- Authentication via email/password and Google OAuth, with password reset flow
- AI performs language understanding only; a deterministic engine enforces every integrity rule
- If the AI API is unavailable, a clearly labeled demo mode runs on deterministic sample data — never a silent fallback disguised as live processing

<br/>

## 15 — Project Structure

```
briefready/
├── frontend/            Next.js app — dashboard, projects, brief editor, export
├── backend/
│   ├── api/              auth · projects · requirements · briefs · estimates
│   ├── ai/                extraction, ambiguity, classification pipelines
│   ├── validation/        deterministic evidence & integrity engine
│   ├── documents/         PDF / DOCX / TXT processing
│   └── database/          models, migrations
├── docs/
└── README.md
```

<br/>

## 16 — API Design

```
POST /api/projects                      GET  /api/projects/{id}/requirements
POST /api/requirements/analyze          GET  /api/requirements/{id}/evidence
POST /api/questions/generate            POST /api/questions/{id}/answer
POST /api/briefs/generate               POST /api/scope/compare
POST /api/estimate                      POST /api/conflicts/detect
POST /api/simulate                      POST /api/tests/generate
```

<br/>

## 17 — Workspace & Export Centre

**Workspace sections:** Dashboard · New Project · My Projects · Requirement Intelligence · Clarification Questions · Project Briefs · Advanced Intelligence · Export Centre

**Export Centre** outputs, in PDF and DOCX: Project Brief · Requirement Checklist · Client Questionnaire · Risk Report · Test Cases.

<br/>

## 18 — Key User Journeys

<table>
<tr><th>Freelancer / Agency</th><th>Non-Technical Client</th></tr>
<tr valign="top">
<td>New Project → Submit Request → Review Classification → Send Questions → Generate Brief → Estimate → Export</td>
<td>Receive Questionnaire → Answer in Plain Language → Confirm Scope → Review Final Brief</td>
</tr>
</table>

<br/>

## 19 — Why This Is Different

| Generic AI Writing Tools | BriefReady |
|:--|:--|
| Fills gaps with assumptions | Separates confirmed from unclear and missing |
| One-shot text generation | Interconnected 10-stage intelligence pipeline |
| No source traceability | Every requirement linked to its original statement |
| Static output | Scope comparison, conflict detection, what-if simulation |
| Requirements only | Requirements **and** generated test cases |

<br/>

## 20 — Roadmap & Getting Started

| Phase | Focus |
|:--|:--|
| **1 · Core Intake** | Project form, natural language input, document upload |
| **2 · Requirement Intelligence** | Extraction, ambiguity detection, missing-info detection, classification |
| **3 · Clarification & Briefs** | Question generation, client response loop, editable project brief |
| **4 · Advanced Intelligence** | Scope radar, cost estimator, conflict detector, what-if simulator, test generation |

**Prerequisites:** Node.js, Python 3.10+, PostgreSQL, Docker

```bash
git clone https://github.com/<your-org>/briefready.git
cd briefready

# Backend
cd backend
python -m venv venv && source venv/bin/activate   # venv\Scripts\activate on Windows
pip install -r requirements.txt
uvicorn app.main:app --reload

# Frontend (new terminal)
cd ../frontend
npm install
npm run dev
```

```env
DATABASE_URL=postgresql://username:password@localhost:5432/briefready
AI_API_KEY=your_api_key
```

> Never commit real API keys or credentials to GitHub.

---

<div align="center">

<img width="100%" src="https://img.shields.io/badge/-%20-6366f1?style=flat-square" height="4"/>

### BriefReady
**Extract · Validate · Clarify · Estimate · Simulate · Deliver**

*No requirement becomes a commitment without evidence.*

</div>
