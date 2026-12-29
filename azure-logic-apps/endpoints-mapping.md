# SiteSnap – Azure Logic Apps REST CRUD Endpoint Mapping

Follows the **COM682 Lab 8** pattern for building RESTful CRUD APIs using **Azure Logic Apps (Consumption)** connected to **Azure SQL Database** and **Azure Blob Storage**.

All five HTTP trigger URLs are configured inside `frontend/js/config.js`. When `USE_MOCK_MODE` is set to `false`, `frontend/js/api.js` calls these live endpoints directly.

---

## Summary Table

| Acronym | Operation | HTTP Method | `config.js` Key | Azure Actions |
| --- | --- | --- | --- | --- |
| **CIA** | Create Individual Asset | `POST` | `CIA_POST_URL` | Blob Storage: *Create blob (V2)* → SQL: *Insert row (V2)* |
| **RAA** | Retrieve All Assets | `GET` | `RAA_GET_ALL_URL` | SQL: *Execute a SQL query (V2)* / *Get rows (V2)* |
| **RIA** | Retrieve Individual Asset | `GET` | `RIA_GET_ONE_URL` | SQL: *Execute a SQL query (V2)* with `@MediaID` parameter |
| **UIA** | Update Individual Asset | `PUT` / `PATCH` | `UIA_PUT_URL` | SQL: *Update row (V2)* on `dbo.MEDIA_ASSETS` |
| **DIA** | Delete Individual Asset | `DELETE` | `DIA_DELETE_URL` | SQL: *Get row* → Blob Storage: *Delete blob (V2)* → SQL: *Delete row (V2)* |

> **CORS Note:** When calling Logic Apps directly from a browser, add `Access-Control-Allow-Origin: *` (or your static site URL) to each Logic App **Response** action header.

---

## 1. CIA — Create Individual Asset (`POST`)

- **Trigger:** *When a HTTP request is received* (`POST`)
- **Workflow Steps:**
  1. Parse JSON body (`fileName`, `mediaType`, `fileContentBase64`, `projectId`, `userId`, `category`, `notes`).
  2. **Azure Blob Storage – Create blob (V2):**
     - Folder path: `/sitesnap-media`
     - Blob name: `@{triggerBody()?['fileName']}`
     - Blob content: `@{base64ToBinary(triggerBody()?['fileContentBase64'])}`
  3. **Azure SQL – Insert row (V2):**
     - Table: `[dbo].[MEDIA_ASSETS]`
     - `BlobURL`: `https://<STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/@{triggerBody()?['fileName']}`
  4. **Response:** Return `201 Created` with the newly inserted asset JSON.

**Sample Request Body:**
```json
{
  "userId": 2,
  "projectId": 1,
  "fileName": "riverside_column_pour_20261228.jpg",
  "mediaType": "image",
  "category": "Structural",
  "notes": "East wing column concrete pour verified.",
  "fileContentBase64": "<BASE64_ENCODED_FILE_BYTES>"
}
```

**Sample Response (`201 Created`):**
```json
{
  "MediaID": 8,
  "UserID": 2,
  "ProjectID": 1,
  "FileName": "riverside_column_pour_20261228.jpg",
  "MediaType": "image",
  "BlobURL": "https://<STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/riverside_column_pour_20261228.jpg",
  "UploadDate": "2026-12-28T11:00:00Z",
  "Category": "Structural",
  "Notes": "East wing column concrete pour verified."
}
```

---

## 2. RAA — Retrieve All Assets (`GET`)

- **Trigger:** *When a HTTP request is received* (`GET`)
- **Workflow Steps:**
  1. **Azure SQL – Execute a SQL query (V2):**
     ```sql
     SELECT m.MediaID, m.UserID, u.FullName AS UploadedBy,
            m.ProjectID, p.ProjectName, m.FileName, m.MediaType,
            m.BlobURL, m.UploadDate, m.Category, m.Notes
     FROM dbo.MEDIA_ASSETS m
     INNER JOIN dbo.PROJECTS p ON m.ProjectID = p.ProjectID
     INNER JOIN dbo.USERS u ON m.UserID = u.UserID
     ORDER BY m.UploadDate DESC;
     ```
  2. **Response:** Return `200 OK` with `body('Execute_a_SQL_query_(V2)')?['resultsets']?['Table1']`.

**Sample Response (`200 OK`):**
```json
[
  {
    "MediaID": 1,
    "UserID": 2,
    "UploadedBy": "Daniel O'Connor",
    "ProjectID": 1,
    "ProjectName": "Riverside Commercial Complex",
    "FileName": "riverside_foundation_pour_01.jpg",
    "MediaType": "image",
    "BlobURL": "https://<STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/riverside_foundation_pour_01.jpg",
    "UploadDate": "2026-11-18T09:15:00Z",
    "Category": "Foundation",
    "Notes": "North wing concrete pour completed ahead of schedule."
  }
]
```

---

## 3. RIA — Retrieve Individual Asset (`GET`)

- **Trigger:** *When a HTTP request is received* (`GET`)
- **Query Parameter:** `?id={MediaID}` (appended automatically by `api.js`)
- **Workflow Steps:**
  1. **Azure SQL – Execute a SQL query (V2):**
     ```sql
     SELECT m.MediaID, m.UserID, u.FullName AS UploadedBy,
            m.ProjectID, p.ProjectName, m.FileName, m.MediaType,
            m.BlobURL, m.UploadDate, m.Category, m.Notes
     FROM dbo.MEDIA_ASSETS m
     INNER JOIN dbo.PROJECTS p ON m.ProjectID = p.ProjectID
     INNER JOIN dbo.USERS u ON m.UserID = u.UserID
     WHERE m.MediaID = @MediaID;
     ```
  2. **Condition:** If row count = 0, return `404 Not Found`; otherwise return `200 OK` with the single object.

---

## 4. UIA — Update Individual Asset (`PUT`)

- **Trigger:** *When a HTTP request is received* (`PUT`)
- **Workflow Steps:**
  1. Parse JSON body (`MediaID`, `ProjectID`, `Category`, `Notes`).
  2. **Azure SQL – Update row (V2):**
     - Table: `[dbo].[MEDIA_ASSETS]`
     - Row ID: `@{triggerBody()?['MediaID']}`
     - Update `ProjectID`, `Category`, and `Notes`.
  3. **Response:** Return `200 OK` with the updated record.

**Sample Request Body:**
```json
{
  "MediaID": 1,
  "ProjectID": 1,
  "Category": "Foundation",
  "Notes": "Updated after structural engineer sign-off."
}
```

---

## 5. DIA — Delete Individual Asset (`DELETE`)

- **Trigger:** *When a HTTP request is received* (`DELETE`)
- **Query Parameter:** `?id={MediaID}` (appended automatically by `api.js`)
- **Workflow Steps:**
  1. **Azure SQL – Get row (V2):** Fetch `FileName` for the given `MediaID`.
  2. **Azure Blob Storage – Delete blob (V2):** Remove `/sitesnap-media/@{body('Get_row_(V2)')?['FileName']}` (configure *Run after* to tolerate `404` if blob was already removed).
  3. **Azure SQL – Delete row (V2):** Delete row where `MediaID = @{triggerOutputs()?['queries']?['id']}`.
  4. **Response:** Return `200 OK` with `{ "deleted": true, "MediaID": <id> }`.

---

## CW1 to CW2 Changes

- Added `Notes NVARCHAR(500)` column to `dbo.MEDIA_ASSETS` for inspection/milestone notes and inline translation.
- Added `USE_MOCK_MODE` toggle and `localStorage` fallback in `frontend/js/config.js` & `api.js` for reliable offline demos.
- Added **Advanced Feature 1:** Python Azure Function v2 (`azure-function/function_app.py`, Lab 7) with `/api/health` and `/api/validate-upload`.
- Added **Advanced Feature 2:** Inline **Translate Note** control inside the **Media Details modal** wired to Azure AI Translator (`TRANSLATOR_API_URL`, Lab 12) instead of a floating assistant button.
- Added **CI/CD pipeline:** `azure-pipelines.yml` (Lab 10) for automated syntax checks and frontend artifact packaging.

