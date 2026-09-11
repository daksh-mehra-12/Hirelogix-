<p align="center">
  <img src="frontend-react/public/logo.png" alt="HireLogix Logo" width="96" height="96" style="border-radius: 20px; box-shadow: 0 10px 25px rgba(255, 107, 74, 0.3);" />
</p>

<h1 align="center">HireLogix</h1>

<p align="center">
  <strong>AI-Powered Job Discovery, Resume Intelligence & Career Management Platform</strong>
</p>

<p align="center">
  <a href="https://github.com/daksh-mehra-12/Hirelogix-iss/actions"><img src="https://img.shields.io/badge/Test%20Suite-42%20Passed-brightgreen.svg?style=for-the-badge&logo=pytest" alt="Test Suite" /></a>
  <a href="https://fastapi.tiangolo.com/"><img src="https://img.shields.io/badge/FastAPI-0.115+-009688.svg?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React%2018-SPA-61DAFB.svg?style=for-the-badge&logo=react&logoColor=black" alt="React 18" /></a>
  <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite%208-Bundler-646CFF.svg?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind%20CSS-Design%20System-38B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" /></a>
  <a href="https://www.sqlite.org/"><img src="https://img.shields.io/badge/SQLite-WAL%20Mode-003B57.svg?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge" alt="License: MIT" /></a>
</p>

<p align="center">
  <img src="docs/images/hero.png" alt="HireLogix Hero Interface" width="100%" />
</p>

---

## 📌 Project Overview

**HireLogix** is a full-stack, enterprise-grade career intelligence platform engineered to eliminate the friction, opacity, and inefficiency of the modern tech job search.

### The Problem
Job hunting for engineers is fragmented across disconnected tools. Candidates scour multiple job boards, blindly submit resumes into opaque Applicant Tracking Systems (ATS) without keyword telemetry, guess how closely their experience matches job descriptions, struggle to draft personalized recruiter outreach emails, and track applications across disjointed spreadsheets.

### The Solution
HireLogix unites the entire job search lifecycle into a single, high-performance workspace:
1. **Multi-Source Job Aggregation**: Scrapes and aggregates live tech roles from leading portals with automated deduplication and salary normalization.
2. **Holographic Resume Intelligence**: Parses PDF resumes to extract skills, experience levels, and domain taxonomy, rigorously screening out non-resume documents.
3. **ATS Content & Structure Audit**: Heuristically scores resumes on action-verb density, quantifiable metrics, and STAR bullet impact, flagging ATS parsing bottlenecks.
4. **Targeted Job Matching & Tailoring**: Quantifies candidate-to-job fit across dimensions (skills, experience, projects) and pinpoints keyword gaps.
5. **Company-Specific Outreach Studio**: Generates tailored cold emails, cover letters, and LinkedIn pitches aligned with candidate achievements and job descriptions.
6. **Kanban Application Tracking**: Provides a drag-and-drop pipeline with per-user data isolation, follow-up alerts, and CSV analytics.

---

## 🚀 Key Features

| Capability | Details |
|---|---|
| 🤖 **Holographic Match Engine** | Multi-dimensional scoring combining exact skill vectorization, partial alias mapping (`matcher.py`), and experience fit calculations. |
| 📄 **ATS Content & Structure Audit** | In-depth lexical audit detecting passive phrasing, metric density, formatting risks, and STAR-format bullet rewrites. |
| 🌐 **Multi-Portal Job Aggregator** | Live scraping pipeline powered by `python-jobspy` & `BeautifulSoup4` with deduplication and deep-link generation. |
| ✉️ **Recruiter Outreach & Cover Letter Studio** | Generates tailored cover letters, recruiter pitches, and cold emails synthesized for specific target companies and roles. |
| 📊 **Visual Kanban Application Pipeline** | Interactive status workflow (`Saved` ➔ `Applied` ➔ `Recruiter Contacted` ➔ `Interview` ➔ `Offer`) with CSV export and strict user isolation. |
| 🔒 **Enterprise-Grade Security** | Password hashing via `bcrypt`, cryptographic JWT authorization, IDOR-protected database queries, and zero hardcoded secrets. |
| 🎨 **Cinematic Interactive UI** | Custom dark/light/system theme tokens, reactive sound synthesis, Three.js orbital particle canvas, and Framer Motion micro-interactions. |
| ⚡ **Offline Resilient Architecture** | Deterministic heuristic fallbacks for matching and outreach when LLM services are offline or API keys are not supplied. |

---

## 🏛️ System Architecture

HireLogix is architected with a decoupled Client-API-Persistence design ensuring rapid page loads, modular micro-services, and zero single-point failures:

<p align="center">
  <img src="docs/images/architecture.png" alt="HireLogix System Architecture" width="100%" />
</p>

### Architecture Flow

```mermaid
flowchart LR
    subgraph Client ["Client Tier (React 18 SPA)"]
        UI[Tailwind & Framer Motion UI]
        State[JWT Session & State Manager]
        Canvas[3D Particle Canvas]
    end

    subgraph Gateway ["API Gateway (FastAPI)"]
        Router["/api/* Route Dispatcher"]
        AuthMid[JWT Bearer Middleware]
        CORS[CORS Policy Guard]
    end

    subgraph Services ["Core Intelligence Engines"]
        MatchSvc[Matcher & Relevance Engine]
        ATSSvc[ATS Content & Format Audit]
        OutreachSvc[Outreach & Cover Letter Engine]
        ScraperSvc[Multi-Portal JobSpy Scraper]
        ParserSvc[PDF Resume Vectorizer]
    end

    subgraph DB ["Persistence Tier"]
        SQL[(SQLite / PostgreSQL WAL)]
        Users[(Users & Hashed Auth)]
        Apps[(Isolated Applications)]
        Jobs[(Cached Job Index)]
    end

    UI -->|REST / JSON| Router
    Router --> AuthMid
    AuthMid --> Services
    Services --> DB
```

---

## 📸 Visual Product Showcase

All screenshots below are captured from the authentic, running HireLogix platform.

### 1. Command Dashboard
Centralized career telemetry showing overall job search health, real-time match ratings, pipeline status distribution, and quick action cards.

<p align="center">
  <img src="docs/images/dashboard.png" alt="HireLogix Central Command Dashboard" width="95%" />
</p>

### 2. Holographic Match Scanner
Deep dimensional comparison between your parsed profile and active job descriptions, visualizing skill overlaps, missing keywords, and qualification match vectors.

<p align="center">
  <img src="docs/images/holographic-scanner.png" alt="Holographic Match Scanner" width="95%" />
</p>

### 3. Live Job Radar & Search
Multi-source job aggregator displaying verified listings, normalized salary bands, location badges, and direct application links.

<p align="center">
  <img src="docs/images/job-search.png" alt="Live Job Radar & Aggregator" width="95%" />
</p>

### 4. ATS Content Intelligence & Structure Audit
Audits uploaded PDF resumes for ATS compliance, scoring action verb frequency, quantifiable impact metrics, and bullet-point strength.

<p align="center">
  <img src="docs/images/ats-analysis.png" alt="ATS Content Intelligence & Structure Audit" width="95%" />
</p>

### 5. Resume-to-JD Tailoring Engine
Generates tailored bullet points and keyword alignment strategies to optimize resumes for specific target roles.

<p align="center">
  <img src="docs/images/resume-tailoring.png" alt="Resume-to-JD Tailoring Engine" width="95%" />
</p>

### 6. Recruiter Outreach Studio & Cover Letter Generator
Produces tailored, high-converting cold outreach emails, LinkedIn pitches, and custom cover letters for any company and job role.

<p align="center">
  <img src="docs/images/outreach-studio.png" alt="Recruiter Outreach Studio & Cover Letter Generator" width="95%" />
</p>

### 7. Kanban Application Pipeline Tracker
Full-lifecycle application management with status tracking, interview scheduling notes, and one-click CSV export.

<p align="center">
  <img src="docs/images/application-tracker.png" alt="Kanban Application Pipeline Tracker" width="95%" />
</p>

### 8. Candidate Profile & Preference Configuration
Manage technical skills, target roles, preferred work modes (Remote, Hybrid, Onsite), salary targets, and AI tone preferences.

<p align="center">
  <img src="docs/images/profile.png" alt="Candidate Profile & Settings" width="95%" />
</p>

---

## 💻 Implementation Highlights

<table width="100%">
  <tr>
    <td width="50%">
      <h4 align="center">Dimensional Match Scoring Engine</h4>
      <img src="docs/images/code/match_engine.png" alt="Match Engine Code" />
    </td>
    <td width="50%">
      <h4 align="center">ATS Metric & STAR Bullet Audit</h4>
      <img src="docs/images/code/ats_analyzer.png" alt="ATS Analyzer Code" />
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <h4 align="center">Company-Specific Outreach & Letter Generator</h4>
      <p align="center">
        <img src="docs/images/code/outreach_generator.png" alt="Outreach Generator Code" width="70%" />
      </p>
    </td>
  </tr>
</table>

---

## 🛠️ Technology Stack

### Backend
- **Framework**: [FastAPI](https://fastapi.tiangolo.com/) (Python 3.10+)
- **ORM & Database**: [SQLAlchemy 2.0](https://www.sqlalchemy.org/) with SQLite (WAL mode enabled) / PostgreSQL support
- **Schema & Validation**: [Pydantic v2](https://docs.pydantic.dev/latest/) & Pydantic-Settings
- **Authentication**: `PyJWT`, `bcrypt` password hashing, Cryptography
- **Document Processing**: `pypdf`, `pdfplumber`, regex text heuristics
- **Scraping**: `python-jobspy`, `beautifulsoup4`, `requests`
- **Testing**: `pytest`, `pytest-asyncio`, `httpx`

### Frontend
- **Framework**: [React 18](https://react.dev/) + [Vite 8](https://vitejs.dev/)
- **Styling**: Vanilla CSS Design Tokens + [Tailwind CSS](https://tailwindcss.com/)
- **Animations & 3D**: [Framer Motion](https://www.framer.com/motion/), [Three.js](https://threejs.org/), Canvas Confetti
- **Icons**: [Lucide React](https://lucide.dev/)
- **Audio Engine**: Web Audio API synthesized procedural sound effects

---

## 📁 Repository Structure

```text
Hirelogix-iss/
├── backend/
│   ├── app.py                    # Server initialization entry point
│   ├── main.py                   # FastAPI app, CORS middleware & SPA static mount
│   ├── config.py                 # Pydantic environment configuration
│   ├── database.py               # Engine, sessionmaker & WAL connection pragmas
│   ├── models/                   # SQLAlchemy declarative database entities
│   │   ├── user.py               # Candidate accounts & hashed credentials
│   │   ├── profile.py            # Candidate resume profiles & skill taxonomies
│   │   ├── application.py        # Application pipeline records
│   │   └── preferences.py        # Theme, sound, and search preferences
│   ├── schemas/                  # Pydantic v2 request/response schemas
│   ├── routes/                   # Modular REST API endpoints
│   │   ├── auth.py               # Registration, login, profile & sessions
│   │   ├── jobs.py               # Portal scraping, saved jobs & CSV export
│   │   ├── resume.py             # PDF upload, parsing & text extraction
│   │   ├── ats.py                # ATS content & structure audit
│   │   ├── tailor.py             # Resume-to-JD tailoring
│   │   ├── outreach.py           # Cold emails, recruiter pitches & cover letters
│   │   ├── applications.py       # Kanban tracker status lifecycle
│   │   └── holographic.py        # Holographic match scanner
│   ├── services/                 # Core business logic & algorithms
│   │   ├── matcher.py            # Dimensional matching & alias taxonomy
│   │   ├── ats_analyzer.py       # Action-verb & metric density scoring
│   │   ├── outreach_generator.py # Company outreach & cover letter synthesis
│   │   ├── resume_parser.py      # PDF text extraction & validation
│   │   └── gemini_service.py     # AI fallback heuristics
│   └── tests/                    # Comprehensive automated pytest test suite
│
├── frontend-react/
│   ├── package.json              # React dependencies & scripts
│   ├── vite.config.js            # Vite build configuration & API proxy
│   ├── public/                   # Static branding & logo assets
│   └── src/
│       ├── App.jsx               # Application root, state & view router
│       ├── index.css             # Theme design tokens & CSS variables
│       ├── components/
│       │   ├── 3d/               # Three.js canvas & space backgrounds
│       │   ├── navigation/       # Header & Sidebar navigation
│       │   ├── ui/               # Reusable modals, toasts, cards
│       │   └── views/            # Dashboard, Search, ATS, Outreach, Kanban
│       └── services/             # API client, auth session & sound engine
│
├── docs/
│   └── images/                   # High-resolution application screenshots
├── .env.example                  # Environment configuration template
├── .gitignore                    # Professional exclusion rules
├── requirements.txt              # Backend dependencies
├── LICENSE                       # MIT Open Source License
└── README.md                     # Platform documentation
```

---

## ⚡ Quickstart Guide

### Prerequisites
- **Python 3.10+** installed
- **Node.js 18+** and **npm** installed

---

### 1. Backend Setup

```bash
# Clone the repository
git clone https://github.com/daksh-mehra-12/Hirelogix-iss.git
cd Hirelogix-iss

# Create and activate a virtual environment
# Windows (PowerShell):
python -m venv .venv
.\.venv\Scripts\activate

# Linux / macOS:
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create environment file from template
# Windows:
copy .env.example .env
# Linux / macOS:
cp .env.example .env

# Run the FastAPI server
python backend/app.py
```
*Backend runs at `http://localhost:8000`. Interactive Swagger docs are available at `http://localhost:8000/docs`.*

---

### 2. Frontend Setup

In a separate terminal:

```bash
# Navigate to frontend directory
cd frontend-react

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```
*Frontend runs at `http://localhost:5173`.*

---

## 🔐 Environment Variables

| Variable | Description | Required in Production | Default |
|---|---|:---:|---|
| `ENVIRONMENT` | Runtime environment (`development`, `production`, `test`) | No | `development` |
| `PORT` | Backend listening port | No | `8000` |
| `DATABASE_URL` | SQLAlchemy connection string (SQLite or PostgreSQL) | No | `sqlite:///./hirelogix.db` |
| `JWT_SECRET_KEY` | Cryptographic secret for signing JWT tokens | **Yes** | Ephemeral dev key |
| `GEMINI_API_KEY` | Google Gemini API key (optional; heuristics active if omitted) | No | `""` |
| `VITE_API_URL` | Backend URL for frontend network requests | No | `http://localhost:8000` |

---

## 📖 API Documentation

HireLogix provides a clean RESTful API specification. Key endpoint groups include:

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a candidate and generate access token
- `POST /api/auth/login` — Authenticate candidate credentials
- `GET  /api/auth/me` — Verify active JWT session and fetch profile
- `PUT  /api/auth/profile` — Update candidate skills, target roles, and location
- `PUT  /api/auth/preferences` — Persist theme, sound, and search preferences

### Job Radar & Aggregation (`/api/jobs`)
- `GET  /api/jobs/search` — Query live postings across portals with query, location, and count
- `GET  /api/jobs/saved` — Retrieve saved candidate jobs
- `POST /api/jobs/{job_id}/save` — Toggle saved job bookmark
- `GET  /api/jobs/export/csv` — Export saved jobs and pipeline data to CSV

### Resume & ATS Intelligence (`/api/resume` & `/api/ats`)
- `POST /api/resume/upload` — Secure PDF upload with validation and text extraction
- `POST /api/resume/parse` — Extract structured technical skills and domain vectors
- `POST /api/ats/analyze` — Run comprehensive ATS scoring, action-verb density, and STAR rewrites

### Outreach & Cover Letters (`/api/outreach`)
- `POST /api/outreach/generate` — Generate company-tailored cold emails & LinkedIn notes
- `POST /api/outreach/cover-letter` — Generate tailored, high-impact cover letters

### Application Kanban Pipeline (`/api/applications`)
- `GET    /api/applications` — Fetch authenticated user's isolated application pipeline
- `POST   /api/applications` — Create a new tracked application
- `PUT    /api/applications/{id}/status` — Transition application status
- `DELETE /api/applications/{id}` — Remove tracked application

---

## 🧪 Testing & Verification

The test suite validates security, business logic, and API contracts.

```bash
# Run backend tests with pytest
python -m pytest backend/tests -v
```

### Verified Test Results
```text
============================== 42 passed in 10.42s ==============================
- test_auth.py: Registration, duplicate rejection, login, invalid credentials (PASS)
- test_applications.py: CRUD operations, IDOR cross-tenant access prevention (PASS)
- test_ats.py: Action-verb density, metric calculation, non-resume document rejection (PASS)
- test_jobs.py: Live scraping, deduplication, URL normalization, CSV export (PASS)
- test_resume.py: PDF parsing, 5MB file upload limit, skill extraction (PASS)
- test_matcher.py: Exact skill matching, partial alias mapping, score bounds (PASS)
- test_recruiter.py: Outbound generator, email mailto formatting, cover letter synthesis (PASS)
```

### Production Build Verification
```bash
cd frontend-react
npm run build
# ✓ built in 650ms — 0 errors, 0 warnings
```

---

## 🌐 Demo

HireLogix is currently optimized for local development and self-hosted environments:
- **Local Development**: Follow the [Quickstart Guide](#-quickstart-guide) above to spin up the full stack locally.
- **Production Single-Origin**: Run `npm run build` inside `frontend-react/`, and FastAPI will automatically serve the production build directly on port `8000`.

---

## 🔮 Future Improvements

- [ ] Automated scheduled job alerts via WebSocket notifications
- [ ] Direct calendar integration for scheduled interview rounds
- [ ] Export tailored resumes directly to styled ATS-friendly PDF templates
- [ ] AI mock technical interview simulator based on specific job descriptions

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'feat: Add AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with passion by <a href="https://github.com/daksh-mehra-12">Daksh Mehra</a>
</p>
