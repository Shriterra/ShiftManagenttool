# 🏥 Shift Management Tool — AI-Driven Roster System

A full-stack application for intelligent shift roster management featuring employee management, shift scheduling, leave tracking, and AI-powered optimization. Built with React + TypeScript frontend and a FastAPI backend, with deep integration across three IBM watsonx platform technologies.

---

## 🤖 IBM watsonx Platform Integration

This solution integrates three specific IBM watsonx products — each serving a distinct role:

### 1. IBM watsonx.ai — `ibm/granite-13b-instruct-v2`

**What it does:** Generates natural-language manager briefings from structured shift data.

**How it is used:**
- The backend's [`shift_backend/services/watsonx.py`](shift_backend/services/watsonx.py) calls the watsonx.ai REST inference endpoint `POST /ml/v1/text/generation?version=2023-05-29` hosted at `https://us-south.ml.cloud.ibm.com`.
- Before each call, it exchanges an IBM Cloud API key for a short-lived IAM bearer token via `https://iam.cloud.ibm.com/identity/token`.
- A structured prompt is built from live shift coverage metrics (total/assigned/unassigned shifts, coverage %, high-severity conflicts, recommendations) and sent to the **ibm/granite-13b-instruct-v2** foundation model.
- The model returns a 3–4 sentence plain-English briefing that is surfaced in the Dashboard under "**watsonx.ai Granite — Schedule Briefing**".
- The REST endpoint `GET /ai/narrative` (FastAPI) orchestrates the call — it first runs the AI optimizer, extracts high-severity conflicts, then calls Granite and returns the narrative alongside coverage metrics.
- The MCP tool `optimize_shifts_mcp` also embeds the Granite narrative in its response, so **IBM Bob** receives it directly when it calls the tool.
- Configuration: `WATSONX_API_KEY`, `WATSONX_PROJECT_ID`, `WATSONX_URL`, `WATSONX_MODEL_ID` in `shift_backend/.env` (see `.env.example`).
- Graceful degradation: if credentials are absent, a fallback message is shown — the app remains fully functional without watsonx configured.

### 2. IBM watsonx Orchestrate (ICA) — OpenAPI Skill

**What it does:** Exposes the entire Shift Management Tool as a first-class IBM watsonx Orchestrate skill.

**How it is used:**
- [`shift_backend/openapi_skill.json`](shift_backend/openapi_skill.json) is an OpenAPI 3.0 spec annotated with IBM skill metadata (`x-ibm-skill-type: api`, `x-ibm-skill-description`).
- Uploading this file to **IBM watsonx Orchestrate → Skills → Import from OpenAPI** registers 12 operations (list/create employees, list/assign/create shifts, approve leaves, run AI optimization, get narratives, audit logs) as a discoverable ICA skill.
- Any IBM consultant on the Orchestrate platform can invoke shift management directly from the Orchestrate interface — no coding required.
- The skill covers all domain operations: employee onboarding, shift assignment, leave approval, conflict detection, workload analysis, and Granite-powered narrative generation.

### 3. IBM Bob (MCP Tool Server) — Model Context Protocol

**What it does:** Exposes 6 structured MCP tools that IBM Bob can call autonomously to manage the entire roster in natural language.

**How it is used:**
- The backend uses **FastMCP** to mount a Model Context Protocol (MCP) server at `http://localhost:8080/mcp/sse`.
- Six tools are registered: `list_employees_mcp`, `create_employee_mcp`, `list_shifts_mcp`, `assign_shift_mcp`, `request_leave_mcp`, `optimize_shifts_mcp`.
- The `optimize_shifts_mcp` tool includes the Granite narrative in its response, connecting **IBM Bob + watsonx.ai** in a single tool call.
- Register the MCP server in Bob's tool configuration and Bob can autonomously execute multi-step workflows: auto-assign rotations, approve leaves and rebalance shifts, detect conflicts, generate utilisation reports — all from a single natural-language instruction.
- The **IBM Bob Consulting Accelerator** page (`/accelerator`) includes a ready-to-use prompt library (6 prompts across Shift Scheduling, Conflict Detection, Leave Management, Workforce Planning, Onboarding, and Rotation Fairness) and an MCP tool catalog.
- Every action Bob takes via MCP is recorded in the immutable audit log, giving full observability of AI-driven operations.

---

## 🌟 Features

### Core Functionality
- **Employee Management** — Add, edit, and manage employee information, positions, and departments
- **Shift Scheduling** — Create, assign, and manage shifts with intelligent conflict detection
- **Leave Management** — Handle leave requests, approvals, and track employee absences
- **AI-Driven Dashboard** — Real-time insights, analytics, and Granite-powered schedule briefings

### AI-Powered Features
- **Smart Conflict Detection** — Automatically identify scheduling conflicts, overlaps, and leave issues
- **Workload Optimization** — Balance employee workload and prevent burnout with AI insights
- **Intelligent Suggestions** — AI-driven recommendations for optimal shift assignments
- **Coverage Analysis** — Monitor shift coverage and staffing levels across departments
- **watsonx.ai Granite Narrative** — Natural-language manager briefing generated live from shift data

### Platform & Integration Features
- **IBM watsonx.ai** — Granite foundation model for schedule narrative generation
- **IBM watsonx Orchestrate** — OpenAPI skill registration for ICA deployment
- **IBM Bob MCP Tools** — 6 tools for natural-language roster management via MCP protocol
- **DASC-Aligned Security** — Immutable audit trail, data classification, and compliance controls
- **Consulting Accelerator** — Prompt library, MCP catalog, and 5-step adoption guide

---

## 🏗️ Architecture

```
shift-management/
├── shift_backend/               # FastAPI backend (Python)
│   ├── server.py               # REST API + MCP server
│   ├── services/
│   │   ├── watsonx.py          # ← IBM watsonx.ai Granite integration
│   │   ├── ai_optimizer.py     # Conflict detection & workload analysis
│   │   ├── rotation.py         # Fair round-robin rotation engine
│   │   ├── audit.py            # Immutable audit trail
│   │   ├── employee.py         # Employee management
│   │   ├── shift.py            # Shift scheduling
│   │   └── leave.py            # Leave management
│   ├── openapi_skill.json      # ← IBM watsonx Orchestrate skill spec
│   ├── models.py               # SQLAlchemy ORM models
│   ├── schemas.py              # Pydantic schemas
│   ├── .env.example            # watsonx credential template
│   └── tests/                  # Test suite
│
├── shift_frontend/              # React frontend (TypeScript)
│   └── src/
│       ├── pages/
│       │   ├── Dashboard.tsx   # watsonx.ai Granite narrative panel
│       │   ├── Accelerator.tsx # IBM Bob prompt library + MCP catalog
│       │   ├── Security.tsx    # Audit trail + compliance controls
│       │   ├── Employees.tsx
│       │   ├── Shifts.tsx
│       │   └── Leaves.tsx
│       └── services/api.ts     # API client
│
├── start.sh                     # Unix/Mac startup script
└── start.ps1                    # Windows startup script
```

---

## 🚀 Quick Start

### Prerequisites
- **Python 3.8+** — [Download](https://www.python.org/downloads/)
- **Node.js 18+** — [Download](https://nodejs.org/)

### Option 1: One-Command Start (Recommended)

#### macOS/Linux:
```bash
./start.sh
```

#### Windows (PowerShell):
```powershell
.\start.ps1
```

This will automatically:
- ✅ Install all dependencies
- ✅ Start the backend on port 8080
- ✅ Start the frontend dev server on port 5173
- ✅ Seed the database with sample data

### Option 2: Manual Start

#### Backend:
```bash
cd shift_backend
python -m venv .venv
source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python server.py
```

#### Frontend (new terminal):
```bash
cd shift_frontend
npm install
npm run dev
```

---

## 🔑 Enabling IBM watsonx.ai (Granite Briefings)

```bash
cp shift_backend/.env.example shift_backend/.env
```

Edit `shift_backend/.env`:
```env
WATSONX_API_KEY=your-ibm-cloud-api-key
WATSONX_PROJECT_ID=your-watsonx-project-guid
WATSONX_URL=https://us-south.ml.cloud.ibm.com        # default
WATSONX_MODEL_ID=ibm/granite-13b-instruct-v2          # default
```

**How to get credentials:**
1. Log in to [https://cloud.ibm.com](https://cloud.ibm.com)
2. Open a watsonx.ai project at [https://dataplatform.cloud.ibm.com](https://dataplatform.cloud.ibm.com)
3. Copy the **Project ID** from Project → Manage → General
4. Create an IBM Cloud API key at [https://cloud.ibm.com/iam/apikeys](https://cloud.ibm.com/iam/apikeys)
5. Paste both values, restart the backend — the Dashboard will show live Granite briefings immediately

---

## 🎙️ Registering as IBM watsonx Orchestrate Skill

1. Open **IBM watsonx Orchestrate** → Skills → Import
2. Upload `shift_backend/openapi_skill.json`
3. All 12 operations are registered as a first-class ICA skill

---

## 🤖 Connecting IBM Bob (MCP)

1. Register the MCP server URL in Bob's tool configuration:
   ```
   http://your-host:8080/mcp/sse
   ```
2. Bob auto-discovers all 6 MCP tools
3. Use the ready-made prompts on the **IBM Bob Accelerator** page (`/accelerator`) to manage your roster in natural language

---

## 🌐 Access the Application

| URL | Description |
|-----|-------------|
| http://localhost:5173 | React frontend |
| http://localhost:8080 | Backend REST API |
| http://localhost:8080/docs | Swagger UI (API docs) |
| http://localhost:8080/mcp | MCP SSE endpoint (IBM Bob) |

---

## 📚 API Reference

### Employee Endpoints
| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/employees` | Create employee |
| `GET` | `/employees` | List employees (filterable) |
| `GET` | `/employees/{id}` | Get by ID |
| `PUT` | `/employees/{id}` | Update |
| `DELETE` | `/employees/{id}` | Deactivate (soft delete) |

### Shift Endpoints
| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/shifts` | Create shift |
| `GET` | `/shifts` | List shifts (filterable) |
| `POST` | `/shifts/{id}/assign` | Assign to employee |
| `POST` | `/shifts/{id}/unassign` | Unassign |
| `POST` | `/shifts/auto-assign` | Fair rotation auto-assign |
| `GET` | `/shifts/rotation-stats` | Fairness distribution stats |

### Leave Endpoints
| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/leaves` | Create leave request |
| `GET` | `/leaves` | List (filterable) |
| `POST` | `/leaves/{id}/approve` | Approve or reject |
| `POST` | `/leaves/{id}/cancel` | Cancel |

### AI & watsonx Endpoints
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/ai/conflicts` | Detect scheduling conflicts |
| `GET` | `/ai/optimize` | Analyse and optimize shifts |
| `GET` | `/ai/workload` | Employee workload distribution |
| `GET` | `/ai/suggest/{shift_id}` | Assignment suggestions |
| `GET` | `/ai/narrative` | **IBM watsonx.ai Granite briefing** |

### Security Endpoints
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/audit-logs` | List audit events (filterable) |
| `GET` | `/audit-logs/summary` | Aggregated audit summary |

---

## 🛠️ Technology Stack

### Backend
| Technology | Role |
|------------|------|
| **IBM watsonx.ai** (`ibm/granite-13b-instruct-v2`) | Natural-language schedule briefing via REST inference API |
| **IBM watsonx Orchestrate** | OpenAPI skill registration (`openapi_skill.json`) |
| **IBM Bob** (FastMCP / MCP protocol) | 6 MCP tools for AI-agent roster management |
| **FastAPI** | REST API framework |
| **FastMCP** | MCP server implementation |
| **SQLAlchemy + SQLite** | ORM and database |
| **Pydantic v2** | Schema validation |
| **Uvicorn** | ASGI server |

### Frontend
| Technology | Role |
|------------|------|
| **React 18 + TypeScript** | UI |
| **Vite** | Build tool |
| **Tailwind CSS** | Styling |
| **Framer Motion** | Animations |
| **React Router** | Routing |
| **Axios** | HTTP client |

---

## 🤖 AI Features Explained

### IBM watsonx.ai Granite Narrative (Dashboard)
The Dashboard calls `GET /ai/narrative` which:
1. Runs the shift optimizer to extract coverage %, conflicts, and recommendations
2. Builds a structured prompt with this data
3. Calls the **ibm/granite-13b-instruct-v2** model on watsonx.ai
4. Displays the 3–4 sentence plain-English briefing in the Dashboard
5. Shows a badge: `● ibm/granite-13b-instruct-v2` when Granite is live, `○ Not configured` otherwise

### Conflict Detection Engine
Automatically detects:
- **Overlapping Shifts** — Employees assigned to multiple shifts on the same day
- **Leave Conflicts** — Shifts assigned during approved leave periods
- **Overwork Issues** — Employees exceeding maximum weekly hours
- **Understaffing** — Departments with low shift coverage
- **Rest Constraint Violations** — S5 (night) → S1 (morning) insufficient rest

### Fair Rotation Engine
- Round-robin assignment prioritising employees with fewest shifts of each type
- Respects leave schedules and position-level eligibility (S1/S5 require L3, S2 requires L2)
- Rotation fairness stats available at `GET /shifts/rotation-stats`

### DASC-Aligned Security
- **Immutable audit trail** — every CREATE/UPDATE/DELETE/ASSIGN/APPROVE logged with timestamp, resource, and IP
- **Data classification: INTERNAL** — no customer PII or financial data
- **Soft delete** — employees deactivated, not hard-deleted, preserving referential integrity
- **Input validation** — Pydantic v2 with EmailStr enforcement on all inputs

---

## 🧪 Testing

```bash
# Backend tests
cd shift_backend
pytest

# Frontend build
cd shift_frontend
npm run build
```

---

## 📦 Production Deployment

### Backend
```bash
cd shift_backend
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8080
```

### Frontend
```bash
cd shift_frontend
npm run build
# Deploy the 'dist' folder to your hosting service
```

---

## 📊 Sample Data

Pre-seeded with:
- **10 Employees** — Engineers at L2/L3 level across teams
- **168 Shifts** — 14 days across 5 shift types (S1–S5)
- **4 Leave Requests** — Various statuses (Pending, Approved)

---

## 🎨 Customisation

### Change API URL
Edit `shift_frontend/.env`:
```env
VITE_API_URL=https://your-api-url.com
```

### Adapt to Your Domain
Replace "shifts" with client engagements, project slots, or on-call rotations — the rotation engine, leave logic, conflict detection, and audit trail are domain-agnostic.

---

## 🐛 Troubleshooting

| Issue | Fix |
|-------|-----|
| Backend won't start | Ensure Python 3.8+ installed; check port 8080 is free |
| Frontend won't start | Ensure Node.js 18+; delete `node_modules` and reinstall |
| Granite narrative not appearing | Add `WATSONX_API_KEY` + `WATSONX_PROJECT_ID` to `shift_backend/.env` |
| MCP tools not found in Bob | Verify backend is running; register `http://localhost:8080/mcp/sse` in Bob's tool config |

---

## 📄 License

This project is the Shift Management Tool — an AI-driven roster management system.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

---

**Built with ❤️ for IBM consulting teams and shift workers** 🏥✨

*Intelligent scheduling, powered by IBM watsonx.ai Granite, watsonx Orchestrate, and IBM Bob.*
