<p align="center">
  <img src="public/logo.png" alt="HireLogix logo" width="112" />
</p>

<h1 align="center">HireLogix</h1>

<p align="center">
  <strong>AI-Powered Career Intelligence Platform</strong><br />
  A practical workspace for resume analysis, job discovery, recruiter outreach, and application tracking.
</p>

<p align="center">
  <a href="https://hirelogix-wd54.onrender.com"><img src="https://img.shields.io/badge/Live_Demo-Open_HireLogix-FF6B4A?style=for-the-badge" alt="Open the live HireLogix demo" /></a>
  <a href="https://github.com/daksh-mehra-12/Hirelogix-"><img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github" alt="HireLogix GitHub repository" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-24.x-339933?logo=node.js&logoColor=white" alt="Node.js 24" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/Firebase-Auth-FFCA28?logo=firebase&logoColor=black" alt="Firebase Authentication" />
  <img src="https://img.shields.io/badge/Gemini-Optional_AI-4285F4?logo=googlegemini&logoColor=white" alt="Optional Gemini integration" />
  <img src="https://img.shields.io/badge/License-MIT-2ea44f" alt="MIT License" />
</p>

---

## Contents

- [Overview](#overview)
- [Problem and approach](#problem-and-approach)
- [Features](#features)
- [Screenshots](#screenshots)
- [Technology](#technology)
- [Architecture](#architecture)
- [Application workflow](#application-workflow)
- [Resume processing](#resume-processing-and-extraction)
- [ATS and keyword scoring](#ats-scoring-and-keyword-matching)
- [AI and machine learning](#ai-and-machine-learning)
- [Job discovery and matching](#job-discovery-and-matching)
- [Authentication and persistence](#authentication-and-session-management)
- [API overview](#api-overview)
- [Project structure](#project-structure)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [Docker and Render](#docker-and-render)
- [Testing and quality](#testing-and-quality)
- [Limitations](#limitations)
- [Future work](#future-work)
- [Author](#author)
- [License](#license)

## Overview

HireLogix is a full-stack career workspace that brings resume review, job search, role matching, recruiter communication, and application tracking together. It is designed to make the steps between preparing a resume and managing an application pipeline easier to inspect and organize.

The interface is a React single-page application. An Express server serves the built frontend and provides authenticated APIs for resume processing, Gemini-assisted generation, job search, profile preferences, and user-scoped records.

## Problem and approach

Job seekers commonly move between separate tools for resume feedback, job discovery, outreach, and application status. That fragmentation makes it harder to connect a resume's evidence to a specific job description and to keep follow-up work organized.

HireLogix combines those workflows in one interface:

1. Extract and inspect resume content.
2. Compare evidence in the resume with job-description terms.
3. Discover jobs and rank them against the search query and available skills.
4. Draft tailored resume content and recruiter outreach.
5. Track saved opportunities and application stages.

Scores and generated text are decision-support aids, not hiring predictions or guarantees. Review all suggestions and verify that they reflect real experience before using them.

## Features

| Area | Implemented capabilities |
| --- | --- |
| Resume library | Upload and analyze resumes, tag records, review analysis history, compare versions, restore a previous version, and export analysis as PDF. |
| Document processing | Validate PDF/DOCX uploads, extract text and section metadata, and use an optional OCR fallback for difficult scanned PDFs. |
| Resume intelligence | Extract skills and profile details, review score dimensions and gaps, inspect skill charts, and view career analytics based on stored resume/search data. |
| ATS analyzer | Run a resume-content audit across skills, impact, cloud/devops, structure, and keyword dimensions, with actionable gap suggestions. |
| JD compatibility panel | In Resume Tailor, compare resume and job-description text with exact keyword overlap, TF-IDF similarity, missing terms, feature contributions, and improvement suggestions. |
| Holographic scanner | Run a resume-only or resume-plus-job-description scan with staged progress, detected entities, score explanations, and report export. |
| Resume tailoring | Compare a resume to a target job description, review replacement suggestions, and track resume versions. |
| Job search | Search live public job sources, paginate results, filter postings, and rank by query relevance and resume-skill overlap when skills are available. |
| Job matching | Show matching and missing skills, relevance information, saved jobs, and job-search history. |
| Applications | Manage an application pipeline with saved, tailored, applied, recruiter-contacted, follow-up, interview, and offer stages. |
| Outreach studio | Draft email, LinkedIn, and cover-letter content using local templates and optional Gemini generation. |
| Profile and settings | Update a candidate profile, job-search preferences, theme/accent, animation, sound, and AI writing preferences. |

Career charts and score histories are derived from the user's saved data and the calculations implemented in the repository. They should not be interpreted as independent labor-market research or validated hiring outcomes.

## Screenshots

These are screenshots captured from the live deployment at 1920×1080. The registration image contains only the blank public form; it has no entered personal data.

| Public landing page | Create-account form |
| --- | --- |
| ![HireLogix public landing page](docs/screenshots/landing.png) | ![Blank HireLogix create-account form](docs/screenshots/registration.png) |

The dashboard, resume analysis, ATS report, scanner, job search, tracker, outreach studio, and settings are behind authentication. No authorized demo account was available during documentation, so no attempt was made to bypass authentication or manufacture screenshots for those views.

## Technology

| Purpose | Technology |
| --- | --- |
| Frontend | React 19.3.1, Vite 8.4.1, JavaScript, TypeScript, Tailwind CSS 4 |
| Backend | Node.js 24.x, Express 5.3.0, TypeScript/JavaScript modules |
| Authentication | Firebase Authentication client integration, server-verified Firebase ID tokens, local email/password authentication, HMAC-signed sessions |
| AI integration | Google GenAI SDK (`@google/genai` 3.7.0); Gemini features are optional and depend on server configuration |
| Resume parsing | `unpdf`/PDF.js, Mammoth, JSZip, and repository-native extraction fallbacks |
| Scoring and visualization | TF-IDF and cosine similarity, a small ridge-regression ATS model, D3, Recharts, and Three.js |
| Data storage | User-scoped JSON records at `data/hirelogix_db.json`; browser local storage is also used for selected preferences and caches |
| Deployment | Docker image based on `node:24-bookworm-slim`, hosted as a Render Docker web service |
| Tests and lint | Node.js test runner with `tsx`; Oxlint |

Versions above reflect the installed dependency tree and local validation environment at the time this README was updated. Package version ranges and the supported Node range are declared in [`package.json`](package.json) and locked by [`package-lock.json`](package-lock.json).

## Architecture

The repository's main data path is a browser SPA calling a same-origin Express API. Express uses the JSON file store for application data, calls external job feeds and optional Gemini endpoints, and verifies Firebase ID tokens when Firebase sign-in is used.

```mermaid
flowchart LR
  person[Candidate] --> browser[Browser]
  browser --> spa[React SPA<br/>Vite build]
  spa -->|same-origin JSON APIs| express[Express server<br/>server.ts]
  spa -->|sign-in| firebase[Firebase Authentication]
  firebase -->|Firebase ID token| express
  express --> verify[Session and request middleware]
  verify --> routes[Resume, ATS, jobs,<br/>outreach, profile APIs]
  routes --> store[User-scoped JSON store<br/>data/hirelogix_db.json]
  routes --> parsing[PDF/DOCX parsing services]
  routes --> gemini[Gemini API<br/>optional]
  routes --> jobs[LinkedIn public jobs,<br/>Remotive, Arbeitnow]
  express --> static[Static client files<br/>dist/ in production]
  static --> browser
  render[Render Docker service] --> express
```

In production, the container builds the Vite client and starts the Express server. Express serves `dist/` and responds to `GET /api/health`. Development mode mounts Vite middleware from the same server process.

## Application workflow

```mermaid
flowchart TD
  A[Open HireLogix] --> B{Authenticated?}
  B -->|No| C[Sign in with email or Google]
  C --> D[Load user profile and preferences]
  B -->|Yes| D
  D --> E[Upload or select resume]
  E --> F[Extract and validate document text]
  F --> G[Review parsed profile and resume analysis]
  G --> H{Choose a career task}
  H --> I[Compare resume with a job description]
  H --> J[Search and rank live job postings]
  H --> K[Draft tailored resume or outreach]
  I --> L[Save versions and analysis history]
  J --> M[Save a job or add an application]
  K --> L
  L --> N[Review analytics and export]
  M --> N
```

## Resume processing and extraction

Server-side upload endpoints accept PDF and DOCX files. The upload service validates the filename, format, payload size, and file signature before extraction. It selects a document parser based on format and checks the resulting text for readability.

```mermaid
flowchart TD
  upload[Authenticated PDF/DOCX upload] --> validate[Filename, size, format,<br/>and content validation]
  validate --> type{File type}
  type -->|PDF| pdf[PDF.js via unpdf]
  type -->|DOCX| docx[Mammoth and JSZip<br/>including tables and text boxes]
  pdf --> quality[Normalize text and assess readability]
  docx --> quality
  quality -->|Insufficient PDF text| native[Native PDF stream fallback]
  quality -->|Insufficient DOCX text| nativeDocx[Native DOCX fallback]
  native --> quality2[Select readable extraction]
  nativeDocx --> quality2
  quality -->|Readable| metadata[Detect sections, lines,<br/>word count, and preview]
  quality2 -->|Still unreadable PDF and Gemini configured| ocr[Optional Gemini PDF OCR]
  ocr --> metadata
  quality2 -->|Still unreadable| error[Return extraction error]
  metadata --> analyze[Rule-based analysis<br/>and optional Gemini enrichment]
  analyze --> persist[Persist to the authenticated user's record]
```

The ATS Analyzer also accepts pasted text and `.txt` input in the client. The authenticated server upload pipeline is specifically for PDF and DOCX. Scanned-PDF OCR is attempted only when Gemini is configured; it is not guaranteed to recover every document.

## ATS scoring and keyword matching

HireLogix has two related but distinct ATS workflows. The main ATS Analyzer uses the deterministic resume-analysis service for a content-focused audit. The separate JD compatibility panel in Resume Tailor uses [`src/utils/atsMlCompatibilityEngine.js`](src/utils/atsMlCompatibilityEngine.js) to compare the supplied resume and job description, preserve common technical terms, compute exact keyword matches and TF-IDF-weighted cosine similarity, and extract a six-value feature vector.

The current features are:

1. Exact job-description keyword overlap.
2. Scaled TF-IDF cosine similarity.
3. Coverage of recognized technical terms.
4. Density of quantified impact indicators.
5. Presence of standard resume sections and contact information.
6. Strong action-verb density.

```mermaid
flowchart LR
  resume[Resume text] --> tokenize[Normalize and tokenize]
  jd[Job-description text] --> tokenize
  tokenize --> compare[Exact term overlap<br/>and missing-term extraction]
  tokenize --> tfidf[TF-IDF vectors<br/>and cosine similarity]
  tokenize --> features[Six normalized features]
  compare --> features
  features --> model[Ridge-regularized linear scorer<br/>trained on repository benchmark corpus]
  model --> score[ATS compatibility score<br/>and pass-probability estimate]
  compare --> suggestions[Evidence-based gap suggestions]
  features --> explain[Feature contribution breakdown]
  score --> report[ATS report]
  suggestions --> report
  explain --> report
```

This is a transparent, repository-level compatibility heuristic, not a commercial ATS implementation. The main content audit and the JD alignment model are separate calculations. See [AI and machine learning](#ai-and-machine-learning) for the benchmark and validation caveats.

## AI and machine learning

HireLogix combines three different kinds of logic; they are not interchangeable:

| Category | Implemented behavior |
| --- | --- |
| Rule-based | File validation and parsing, resume section detection, exact skill/keyword extraction, score features, job-query relevance, skill overlap, and structured fallback drafts. |
| Statistical / machine learning | TF-IDF weighting and cosine similarity are calculated from each resume/JD pair. A deterministic ridge-regularized linear scorer is fitted using batch gradient descent to a fixed 25-example repository corpus (20 training examples and 5 holdout examples); a logistic transform supplies the displayed pass-probability estimate. |
| Generative AI | When `GEMINI_API_KEY` is configured, Gemini can provide structured resume analysis, OCR for difficult PDFs, resume rewrite assistance, cover letters, and outreach text. Some server handlers use bounded waits and return or keep algorithmic results if AI is unavailable. |

The regression corpus is small and hand-authored for implementation testing. It is not a representative labor-market dataset, an independently audited benchmark, or evidence of predictive accuracy in real hiring. The model and score are not validated to predict interviews, offers, or ATS decisions. No accuracy or placement claim is made here.

AI output is optional and must be checked for correctness. Do not add a skill, credential, result, or metric to a resume unless it is true. In particular, treat example wording in rule-based suggestions as a template, not as verified candidate history.

```mermaid
flowchart TD
  input[Validated resume text] --> baseline[Rule-based parsing and analysis]
  input --> configured{GEMINI_API_KEY configured?}
  configured -->|No| persist[Use deterministic result]
  configured -->|Yes| request[Request structured Gemini analysis]
  request --> bounded[Apply handler-specific time limit]
  bounded --> valid{Valid structured response?}
  valid -->|Yes| merge[Use AI enrichment with resume analysis]
  valid -->|No, error, or timeout| persist
  baseline --> persist
  merge --> persist
  persist --> store[Persist user-scoped result]
  pdf[Scanned or garbled PDF] --> ocr{Gemini available?}
  ocr -->|Yes| request
  ocr -->|No| baseline
```

Gemini is a provider integration, not a local model. The ATS feature model described above is a separate deterministic regression calculation.

## Job discovery and matching

The job-search service requests public postings from the LinkedIn guest jobs endpoint, Remotive, and Arbeitnow. It combines results, removes duplicate title/company pairs, computes query relevance, and compares inferred posting skills with skills extracted from the user's resume when available.

```mermaid
flowchart TD
  query[Role, location, page, and result count] --> parallel[Query public job sources in parallel]
  parallel --> li[LinkedIn guest jobs]
  parallel --> rem[Remotive remote jobs API]
  parallel --> arb[Arbeitnow job-board API]
  li --> normalize[Normalize posting fields]
  rem --> normalize
  arb --> normalize
  normalize --> skill[Infer available required-skill terms]
  skill --> dedupe[Deduplicate title/company]
  dedupe --> relevance[Score role and location relevance]
  relevance --> compare{Resume skills available?}
  compare -->|Yes| match[Compute skill overlap and missing skills]
  compare -->|No| noMatch[Rank by query relevance only]
  match --> rank[Sort, filter, and paginate]
  noMatch --> rank
  rank --> response[Return jobs and source metadata]
```

Job feeds are external services and may change, rate-limit, or return no results. The server currently passes an empty benchmark fallback list to the live search service; the UI should not be interpreted as a guaranteed job inventory.

## Authentication and session management

Email/password accounts are stored in the local server database. Passwords are hashed with salted Node.js `scrypt`; successful sign-in receives an HMAC-SHA256 signed session token. The frontend also supports Firebase/Google authentication, with Firebase ID tokens verified by the server before a HireLogix session is issued.

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant Firebase as Firebase Auth
  participant API as Express API
  participant Store as JSON user store
  User->>Browser: Sign in with email/password or Google
  alt Email and password
    Browser->>API: POST /api/auth/login
    API->>Store: Find user and verify scrypt hash
  else Google sign-in
    Browser->>Firebase: Complete Google sign-in
    Firebase-->>Browser: Firebase ID token
    Browser->>API: POST /api/auth/firebase or /api/auth/google
    API->>Firebase: Verify ID token with Identity Toolkit
    Firebase-->>API: Verified user identity
    API->>Store: Ensure user record
  end
  API-->>Browser: HMAC session and HttpOnly cookie
  Browser->>API: Authenticated API request
  API->>API: Verify session and enforce route access
  API-->>Browser: User-scoped response
```

The server accepts the session from an Authorization bearer token or the `hlx_session` cookie. HTTPS cookies use `HttpOnly`, `Secure`, `SameSite=None`, and `Partitioned` attributes; state-changing cookie-authenticated requests are subject to an origin/request-header check. In production, `SESSION_SECRET` is required. These controls do not replace a production security review or sound secrets management.

## Database and persistence

The Express data store is implemented in [`src/server/databaseStore.js`](src/server/databaseStore.js). It reads and writes user-scoped records to `data/hirelogix_db.json`, including profiles, preferences, resumes, saved jobs, applications, and job-search history.

```mermaid
flowchart LR
  request[Authenticated API request] --> identity[Resolve verified user ID]
  identity --> store[HireLogixDatabaseStore]
  store --> state[In-memory state]
  state --> file[data/hirelogix_db.json]
  store --> scoped[Filter or update records<br/>for that user]
  scoped --> response[API response]
  firebase[Firebase Auth] -. identity verification .-> identity
  rules[firestore.rules] -. policy configuration .-> firestore[Cloud Firestore<br/>not the primary server store]
```

Firebase is used for authentication integration, and the repository contains Firestore security rules. The primary server-side resume and application store described above is the JSON file; the presence of Firestore rules does not mean these records are currently persisted to Cloud Firestore.

## API overview

The API is mounted in [`server.ts`](server.ts). Authentication routes and health/status checks are available before login; the remaining `/api` routes require a valid session.

| Route | Purpose | Access |
| --- | --- | --- |
| `GET /api/health` | Health check used by deployment monitoring. | Public |
| `GET /api/ai/status` | Reports whether Gemini is configured and the selected model. | Public |
| `POST /api/auth/register`, `POST /api/auth/login` | Create or authenticate a local account. | Public |
| `POST /api/auth/firebase`, `POST /api/auth/google` | Exchange a verified Firebase identity for a HireLogix session. | Public |
| `GET /api/auth/me`, `POST /api/auth/logout` | Inspect or clear the current session. | Public |
| `GET /api/dashboard/summary` | User-specific dashboard summary and metrics. | Protected |
| `GET /api/resumes`, `POST /api/resumes*` | List, analyze, upload, tag, version, restore, or delete resumes. | Protected |
| `POST /api/parse-document` | Parse supported document input. | Protected |
| `POST /api/charts/skill-bubbles`, `POST /api/charts/skill-heatmap` | Build resume skill chart datasets. | Protected |
| `GET /api/jobs`, `POST /api/jobs/search` | Search jobs and return relevance/skill matching data. | Protected |
| `/api/jobs/saved*`, `/api/jobs/search-history` | Manage saved jobs and search history. | Protected |
| `/api/applications*` | Create, update, list, and delete application records. | Protected |
| `PUT /api/profile`, `PUT /api/preferences` | Update the current user's profile and settings. | Protected |
| `POST /api/ai/analyze-resume`, `/api/ai/fix-resume` | Optional Gemini resume analysis and rewrite assistance. | Protected |
| `POST /api/ai/cover-letter`, `POST /api/ai/outreach` | Optional AI-assisted career communication. | Protected |

ATS compatibility calculations are implemented in the frontend utility rather than a dedicated `/api/ats` route. Exact response fields are defined alongside each route and service in the repository.

## Project structure

```text
.
├── data/
│   └── hirelogix_db.json              # Local user-scoped JSON store
├── docs/
│   └── screenshots/                   # Captured public UI screenshots
├── public/
│   └── logo.png
├── src/
│   ├── components/
│   │   ├── 3d/                        # Three.js visual background components
│   │   ├── navigation/                # Header and authenticated sidebar
│   │   ├── ui/                        # Resume, analytics, chart, and export UI
│   │   └── views/                     # Dashboard, ATS, scanner, jobs, tracker, etc.
│   ├── context/                       # Firebase context
│   ├── lib/                           # Firebase client setup
│   ├── server/                        # Auth, JSON store, parsing, and job feeds
│   ├── services/                      # API, auth, resume, and LinkedIn services
│   ├── utils/                         # ATS scoring, extraction, analytics, helpers
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── Dockerfile
├── firebase-applet-config.json
├── firestore.rules
├── package.json
├── package-lock.json
├── server.ts                          # Express API and production static server
└── vite.config.js
```

## Run locally

Use Node.js `>=24.12.0 <25` and npm. The API and Vite development client are started together by `npm run dev`.

Replace angle-bracket placeholders before running commands. `GEMINI_API_KEY` is optional; omit it unless you have a real key. `SESSION_SECRET` is required in production and is set explicitly in these examples for a consistent local setup.

### Windows (PowerShell)

```powershell
git clone https://github.com/daksh-mehra-12/Hirelogix-.git
Set-Location Hirelogix-
npm ci
$env:SESSION_SECRET = "<generate-a-strong-random-secret>"
# Optional; use a real Gemini API key to enable provider-backed features.
# $env:GEMINI_API_KEY = "<your-gemini-api-key>"
$env:GEMINI_MODEL = "gemini-4-hydrogen"
npm run dev
```

Open `http://localhost:3000`. To run tests from PowerShell:

```powershell
$testFiles = git ls-files | Where-Object { $_ -match '\.test\.(js|ts)$' }
node --import tsx --test $testFiles
```

### Linux and macOS (Bash)

```bash
git clone https://github.com/daksh-mehra-12/Hirelogix-.git
cd Hirelogix-
npm ci
export SESSION_SECRET="<generate-a-strong-random-secret>"
# Optional; use a real Gemini API key to enable provider-backed features.
# export GEMINI_API_KEY="<your-gemini-api-key>"
export GEMINI_MODEL="gemini-4-hydrogen"
npm run dev
```

Open `http://localhost:3000`. To run tests:

```bash
node --import tsx --test $(git ls-files | grep -E '\.test\.(js|ts)$')
```

Build the production client with `npm run build`; run the configured linter with `npm run lint`. There is no `test` script in `package.json`; use the Node test-runner commands above. The project reads process environment variables directly; `.env.example` is a reference file and is not automatically loaded by the current start scripts.

## Environment variables

Use placeholders in documentation and set real values only in your local shell or deployment secret manager. Never commit credentials.

| Variable | Required | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | Required when `NODE_ENV=production` | Secret used to sign server session tokens. Generate a strong, unique value. |
| `GEMINI_API_KEY` | Optional | Enables Gemini-assisted analysis, OCR, rewriting, cover-letter, and outreach features. |
| `GEMINI_MODEL` | Optional | Gemini model identifier; defaults in `server.ts` to `gemini-4-hydrogen`. |
| `PORT` | Optional | HTTP listen port; defaults to `3000` locally. The Docker image sets it to `10000`. |

Firebase client configuration is read from the existing `firebase-applet-config.json`; configure allowed domains and sign-in providers in the associated Firebase project when using Google sign-in. Do not copy Firebase configuration values or credentials into README examples.

## Docker and Render

The existing [`Dockerfile`](Dockerfile) uses Node.js 24, installs the locked dependencies, builds the frontend, and runs `npm start` under `NODE_ENV=production` on port `10000`.

Build and run locally:

```bash
docker build -t hirelogix .
docker run --rm -p 10000:10000 \
  -e SESSION_SECRET="<generate-a-strong-random-secret>" \
  hirelogix
```

Add `GEMINI_API_KEY` and, if needed, `GEMINI_MODEL` only when enabling Gemini features. Set deployment secrets in Render's environment settings, not in the repository. The configured deployment branch is `production-deploy`; use the Docker runtime and check `/api/health` after a deploy. The live demo is [hirelogix-wd54.onrender.com](https://hirelogix-wd54.onrender.com).

**Persistence note:** Render's filesystem is ephemeral unless a persistent disk is configured and mounted appropriately. The current JSON store writes to `data/hirelogix_db.json`; records can be lost when an ephemeral instance is replaced. Do not use the public deployment for private resumes or sensitive personal information.

## Testing and quality

Validation run for this documentation update:

| Check | Result |
| --- | --- |
| Automated tests | **93 passed, 0 failed** using `node --import tsx --test` with all tracked `.test.js` and `.test.ts` files. |
| Production build | **Passed** with Vite 8.4.1. The build reports a large JavaScript chunk warning (>500 kB); output was still generated successfully. |
| npm security audit | **0 vulnerabilities** reported for the full dependency tree. |
| Oxlint | **Blocked by the host**, not a reported lint result: Windows Application Control blocked the Oxlint native `.node` binding. The package reports a missing native binding as a consequence. |
| Docker build | **Not run**: Docker CLI is not installed in the current environment. |
| Live deployment | `GET /api/health` returned HTTP 200 with `{"ok":true}` during this update. |
| Authenticated UI screenshots | **Not captured**: no authorized demo account was supplied. Public landing and blank registration pages only are shown above. |

No test/build results from an earlier run are presented as current. PDF fixtures emitted parser warnings during tests, but all test assertions passed.

## Limitations

- The JSON file store is not a managed or horizontally scalable database; ephemeral hosting requires a persistent storage strategy.
- Gemini behavior depends on a valid API key, model availability, network access, and provider limits. With no configured key, Gemini-only capabilities are unavailable and deterministic fallbacks may be used.
- ATS scores are heuristic and derived from a small fixed benchmark-trained model. They do not predict real applicant tracking outcomes.
- Suggested rewrites must be reviewed. Never adopt generated or sample metrics, skills, or achievements that are not true.
- Job listings depend on external sources and may be incomplete, stale, unavailable, or subject to upstream changes.
- The live deployment requires authentication for the main workspace. Recruiter review of authenticated screens needs an authorized demo account.

## Future work

- Move server-side user data from the local JSON file to a durable database with migrations and backups.
- Add a secure, documented demo environment with synthetic test records and a least-privilege demo account.
- Add end-to-end browser tests for authentication and key workflows.
- Improve client bundle splitting and add performance budgets.
- Evaluate ATS scoring on a larger, representative, consented dataset before making predictive claims.
- Add source health/availability telemetry and resilient job-feed adapters.

## Author

**Daksh Mehra** — software engineer and creator of HireLogix.

- GitHub: [@daksh-mehra-12](https://github.com/daksh-mehra-12)
- Project repository: [daksh-mehra-12/Hirelogix-](https://github.com/daksh-mehra-12/Hirelogix-)
- Live demo: [hirelogix-wd54.onrender.com](https://hirelogix-wd54.onrender.com)

## License

This project is distributed under the [MIT License](LICENSE).
