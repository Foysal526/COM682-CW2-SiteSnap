# SiteSnap — Cloud-Native Construction Site Progress Platform

**Module:** COM682 Cloud Native Development — Coursework 2 (Ulster University)

SiteSnap is a lightweight, beginner-friendly construction site progress photo and video sharing platform built with **HTML, CSS, vanilla JavaScript**, **Python (Azure Functions)**, **Azure SQL Database**, **Azure Blob Storage**, **Azure Logic Apps (REST CRUD)**, and **GitHub + Azure DevOps Pipelines**.

---

## Folder Structure

```text
COM682-CW2-SiteSnap/
├── frontend/
│   ├── index.html              # Single-page dashboard (Dashboard, Projects, Gallery, Team & Settings)
│   ├── css/styles.css          # Navy (#0f1f3d) & amber (#f59e0b) theme
│   ├── images/                 # Local construction photos for the 7 sample media assets
│   └── js/
│       ├── config.js           # Centralized API URLs & USE_MOCK_MODE toggle
│       ├── api.js              # CRUD wrappers (CIA/RAA/RIA/UIA/DIA), users API, & mock fallback
│       └── app.js              # UI rendering, filters, modals, Team & Settings, and toasts
├── database/
│   └── schema.sql              # 3NF Azure SQL schema + seed data
├── azure-function/
│   ├── function_app.py         # Python v2 Function: /api/health & /api/validate-upload
│   ├── requirements.txt        # Minimal dependency (azure-functions)
│   └── host.json               # Azure Functions v2 host configuration
├── azure-logic-apps/
│   └── endpoints-mapping.md    # Lab 8 REST CRUD payload & action docs
├── azure-pipelines.yml         # Lab 10 Azure DevOps CI build pipeline
├── .gitignore
└── README.md
```

---

## 1. Run Locally (Quick Start — Mock Mode)

Out of the box, `frontend/js/config.js` has `USE_MOCK_MODE: true`, so everything works immediately offline with `localStorage` persistence and local photos in `frontend/images/`.

### Option A: Python Local Server (Recommended)

From the project root (`COM682-CW2-SiteSnap/`):

```powershell
python -m http.server 8000 --directory frontend
```

Then open **http://localhost:8000** in your browser.

### Option B: VS Code Live Server / Direct Open

- Right-click `frontend/index.html` → **Open with Live Server**, or
- Double-click `frontend/index.html` to open it directly in your browser.

### What You Can Test Immediately

- **Dashboard:** View live KPI counters (`Active Projects`, `Total Media Assets`, `Site Photos`, `Inspection Videos`), project cards, and the media gallery.
- **Projects:** Click any project card to filter its uploaded media assets.
- **Media Gallery:** Search by filename/notes/project and filter by project, category, or media type (Photo/Video).
- **Upload Media (Create):** Click **Upload Media**, select a `.jpg`, `.png`, or `.mp4`, add a category and milestone note, and submit (validated using the same rules as the Python Azure Function).
- **Media Details (Retrieve / Update / Delete):** Click any media card to view metadata & Blob URL, translate the milestone note inline via Azure AI Translator (mock preview in offline mode), edit its project/category/notes and click **Save Changes**, or click **Delete Asset**.
- **Team & Settings:** Open **Team & Settings** in the sidebar to view `dbo.USERS`, add a new team member, change any user's role (matching all 7 SQL `CK_USERS_Role` roles), inspect API endpoint configuration status (`Configured` vs `Placeholder`), or click **Reset Demo Data**.

> **Tip:** Press `Ctrl+Shift+R` (hard refresh) if your browser caches an older version of `api.js` or `app.js`. Use **Reset Demo Data** in the sidebar or **Team & Settings** view to restore the initial 7 media assets and 4 users.

---

## 2. Deploy Azure SQL Database

1. Create an **Azure SQL Database** (Basic / Free Serverless tier) in the Azure Portal.
2. Allow your client IP and Azure services in **Networking → Firewall rules**.
3. Open **Query editor** (or SSMS / Azure Data Studio) and run [`database/schema.sql`](database/schema.sql).
4. Confirm the 3 normalized tables (`USERS`, `PROJECTS`, `MEDIA_ASSETS`) are created and seeded (`4`, `4`, and `7` rows).

---

## 3. Create Azure Blob Storage Container

1. Create a **Storage Account** (Standard, LRS).
2. Under **Data storage → Containers**, create a container named `sitesnap-media`.
3. Configure **Public access level** to *Blob (anonymous read access for blobs only)* if you want direct browser previews, or use SAS URLs.
4. Note your container base URL: `https://<YOUR_STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media`.

---

## 4. Wire the 5 Azure Logic App CRUD Endpoints (Lab 8)

Create 5 Consumption Logic Apps following [`azure-logic-apps/endpoints-mapping.md`](azure-logic-apps/endpoints-mapping.md):

1. `CIA` (**POST**) → Blob Storage *Create blob (V2)* → SQL *Insert row (V2)*
2. `RAA` (**GET**) → SQL *Execute a SQL query (V2)*
3. `RIA` (**GET** `?id=`) → SQL *Execute a SQL query (V2)* filtered by `MediaID`
4. `UIA` (**PUT**) → SQL *Update row (V2)*
5. `DIA` (**DELETE** `?id=`) → SQL *Get row* → Blob *Delete blob (V2)* → SQL *Delete row (V2)*

Paste all 5 HTTP trigger URLs into `frontend/js/config.js`, set `BLOB_CONTAINER_BASE_URL`, and switch:

```js
USE_MOCK_MODE: false,
```

You can confirm each endpoint flips from **Placeholder** to **Configured** inside the **Team & Settings** view.

---

## 5. Run & Deploy the Python Azure Function (Lab 7)

Run locally with **Azure Functions Core Tools**:

```powershell
cd azure-function
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
func start
```

Test endpoints:
- `GET http://localhost:7071/api/health`
- `POST http://localhost:7071/api/validate-upload`

Deploy to Azure:

```powershell
func azure functionapp publish <YOUR_FUNCTION_APP_NAME>
```

Paste the live function URL (with `?code=<KEY>`) into `AZURE_FUNCTION_VALIDATE_URL` in `frontend/js/config.js`.

---

## 6. Connect GitHub to Azure DevOps Pipelines (Lab 10)

1. Push this repository to GitHub with `main` as the default branch.
2. In **Azure DevOps → Pipelines → New pipeline**, choose **GitHub** and select this repo.
3. Choose **Existing Azure Pipelines YAML file** → `/azure-pipelines.yml`.
4. Run the pipeline. Every push to `main` automatically:
   - Checks all required project files exist.
   - Runs `node --check` on `config.js`, `api.js`, and `app.js`.
   - Runs `python -m py_compile` on `azure-function/function_app.py`.
   - Packages `frontend/` into a downloadable `.zip` build artifact (`sitesnap-frontend`).

---

## CW1 to CW2 Changes

- **`Notes` column:** Added `Notes NVARCHAR(500)` to `dbo.MEDIA_ASSETS` for site milestone and inspection notes.
- **`USE_MOCK_MODE`:** Added an offline/live toggle in `frontend/js/config.js` backed by `localStorage` and local images in `frontend/images/`.
- **Advanced Feature 1 — Python Azure Function (Lab 7):** Added `azure-function/function_app.py` with `GET /api/health` and `POST /api/validate-upload`.
- **Advanced Feature 2 — Azure AI Translator (Lab 12):** Added an inline **Translate Note** button inside the **Media Details modal** wired to `TRANSLATOR_API_URL` (no floating widget).
- **CI/CD Pipeline (Lab 10):** Added `azure-pipelines.yml` connected to GitHub `main` for automated JS/Python validation and frontend artifact packaging.

---

## Security Reminder

Keep all keys, SAS signatures, and credentials out of Git. `frontend/js/config.js` contains placeholders only, and `.gitignore` excludes `.env`, `local.settings.json`, and Python virtual environments.
