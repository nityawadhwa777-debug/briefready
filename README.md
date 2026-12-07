# BriefReady

Enterprise AI Requirement Intelligence & Project Scope Engineering Platform.

BriefReady converts incomplete, ambiguous, or multi-format client requests into structured, evidence-anchored, execution-ready software specifications.

## Core Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, TipTap Rich-Text Editor, Lucide Icons, Vite.
- **Backend**: Node.js + Express (`server.ts`), built-in `node:sqlite` (`data/briefready.db`), server-side `@google/genai` (`gemini-4-hydrogen`), `unpdf` + `mammoth` for real PDF/DOCX/TXT extraction, and `pdfkit` + `docx` for client-ready document exports.
- **Authentication**: Email/Password (`crypto.scrypt` + HMAC-SHA256 `HttpOnly` cookie & in-memory Bearer token), password reset verification flow, and optional Google Sign-In via Firebase Auth (`firebase-admin` `verifyIdToken`).

## Connected 10-Stage Workflow

1. **Smart Requirement Extraction**: Extracts requirements anchored with verbatim source quotes from client inputs.
2. **Ambiguity Detection**: Surfaces subjective words (`modern`, `fast`, `user-friendly`, `ASAP`) with measurable clarification options.
3. **Missing Information Detection**: Flags missing technical, payment, content, and security dependencies.
4. **Smart Question Generator**: Builds prioritized (`High`, `Medium`, `Low`) client questionnaires.
5. **Automatic Project Brief Generator**: Editable TipTap brief keeping unconfirmed items explicitly marked `To Be Confirmed`.
6. **Scope Change Radar**: Compares revised client updates against preserved `Baseline v1` versions.
7. **Smart Effort & Cost Estimator**: Produces effort, duration, cost, and team estimates with explicit assumptions and uncertainty factors.
8. **Requirement Conflict Detector**: Detects incompatible requirements (e.g., offline-only vs. real-time sync) with resolution options.
9. **What-If Project Simulator**: Models feature additions/removals against baseline estimates.
10. **Requirement-to-Test Intelligence**: Generates traceable test conditions linked to requirement IDs and client evidence.

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (`.env`):
   - `GEMINI_API_KEY`: Gemini API key for live AI requirement intelligence (configured automatically via Settings > Secrets in AI Studio).
   - `APP_URL`: Application base URL.
3. Start development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Demo Project Evaluation

Navigate to **New Project → Use Demo Project File** to:
- Download a real formatted **PDF**, **DOCX**, or **TXT** sample client brief (`Veloce Atelier`).
- Re-upload the downloaded file to verify real server-side document text extraction, or click **One-Click Load Demo Project** to explore all 10 stages immediately.
