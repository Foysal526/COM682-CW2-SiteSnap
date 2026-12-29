# SiteSnap

Cloud-native construction site progress photo and video sharing platform built for **COM682 Cloud Native Development — Coursework 2 (Ulster University)**.

**Live Site (Azure Static Website):** https://sitesnapcw2blob01.z13.web.core.windows.net/

---

## Features

- **Dashboard:** KPI cards, project overview, and live media gallery.
- **Projects:** Filter uploaded progress media by construction site.
- **Media Gallery:** Search and filter by project, category, and media type (Photo / Video).
- **Full CRUD (Azure Logic Apps + SQL + Blob Storage):** Upload, view, update, and delete construction photos and videos.
- **Upload Validation (Python Azure Function):** Validates file type (`.jpg`, `.png`, `.mp4`), size limits (10 MB images / 50 MB videos), project, category, and filename normalization.
- **Inline Translation (Azure AI Translator):** Translate milestone notes inside the Media Details modal (`FR`, `ES`, `DE`, `PL`).
- **Team & Settings:** View `dbo.USERS`, add members, update roles, and check API endpoint status.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Static Hosting | Azure Blob Storage (`$web`) |
| Media Storage | Azure Blob Storage (`sitesnap-media`) |
| Database | Azure SQL Database (3NF: `USERS`, `PROJECTS`, `MEDIA_ASSETS`) |
| REST API (CRUD) | Azure Logic Apps (`CIA`, `RAA`, `RIA`, `UIA`, `DIA`) |
| Validation API | Python Azure Function v2 (`GET /api/health`, `POST /api/validate-upload`) |
| AI Translation | Azure AI Translator v3.0 (`uksouth`) |
| CI/CD | GitHub Actions (`.github/workflows/deploy-web.yml`) |

---

## Project Structure

```text
COM682-CW2-SiteSnap/
├── .github/
│   └── workflows/
│       └── deploy-web.yml             # Auto-deploy frontend to Azure $web
├── azure-function/
│   ├── function_app.py                # Python v2 Function (/api/health, /api/validate-upload)
│   ├── host.json                      # Azure Functions host config
│   ├── local.settings.json            # Local settings (gitignored)
│   └── requirements.txt               # Python dependencies
├── azure-logic-apps/
│   └── endpoints-mapping.md           # REST CRUD endpoint documentation
├── database/
│   └── schema.sql                     # 3NF Azure SQL schema + seed data
├── frontend/
│   ├── css/styles.css                 # Responsive dashboard styling
│   ├── images/                        # 7 sample construction site photos
│   ├── js/
│   │   ├── api.js                     # CRUD, validator & translator API wrappers
│   │   ├── app.js                     # UI rendering, filters, modals & Team view
│   │   ├── config.example.js          # Safe config template (committed)
│   │   └── config.js                  # Live Azure endpoints & keys (gitignored)
│   └── index.html                     # Main single-page application
├── .gitignore
└── README.md
```

---

## Run Locally

```powershell
Copy-Item frontend/js/config.example.js frontend/js/config.js
python -m http.server 8000 --directory frontend
```

Open **http://localhost:8000** (defaults to `USE_MOCK_MODE: true` for offline testing).

---

## Security Note

Live keys and Logic App SAS URLs are kept inside the gitignored `frontend/js/config.js` (and uploaded privately to `$web/js/config.js`), never committed to GitHub.
