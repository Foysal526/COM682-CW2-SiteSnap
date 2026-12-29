/**
 * SiteSnap — REST API Service Layer (CRUD + Validator + Translator)
 *
 * Wraps the 5 Azure Logic App CRUD endpoints (CIA, RAA, RIA, UIA, DIA),
 * the Python Azure Function validator, and the optional Azure AI Translator.
 * Automatically uses localStorage mock data when SITESNAP_CONFIG.USE_MOCK_MODE is true.
 */

(function () {
  const cfg = window.SITESNAP_CONFIG;
  const STORAGE_KEY = "sitesnap_mock_media_v3";
  const USERS_STORAGE_KEY = "sitesnap_mock_users_v1";

  // Helper to build distinct offline SVG construction scene thumbnails as data URIs
  function makeSceneThumb(scene, title, subtitle, accentColor, bgStart, bgEnd, isVideo) {
    const artwork = {
      foundation: `
        <rect x="60" y="210" width="480" height="84" fill="rgba(148,163,184,0.35)" rx="4"/>
        <rect x="90" y="180" width="120" height="114" fill="rgba(203,213,225,0.28)" stroke="${accentColor}" stroke-width="2"/>
        <rect x="240" y="160" width="150" height="134" fill="rgba(203,213,225,0.22)" stroke="${accentColor}" stroke-width="2"/>
        <g stroke="${accentColor}" stroke-width="3" opacity="0.85">
          <line x1="420" y1="294" x2="420" y2="120"/><line x1="420" y1="120" x2="530" y2="165"/>
          <line x1="420" y1="145" x2="480" y2="145"/>
        </g>`,
      scaffolding: `
        <g stroke="${accentColor}" stroke-width="3" opacity="0.8">
          <line x1="90" y1="70" x2="90" y2="294"/><line x1="180" y1="70" x2="180" y2="294"/>
          <line x1="270" y1="70" x2="270" y2="294"/><line x1="360" y1="70" x2="360" y2="294"/>
          <line x1="450" y1="70" x2="450" y2="294"/><line x1="510" y1="70" x2="510" y2="294"/>
          <line x1="90" y1="115" x2="510" y2="115"/><line x1="90" y1="175" x2="510" y2="175"/>
          <line x1="90" y1="235" x2="510" y2="235"/>
          <line x1="90" y1="175" x2="180" y2="115" stroke-width="2"/>
          <line x1="270" y1="235" x2="360" y2="175" stroke-width="2"/>
          <line x1="450" y1="175" x2="510" y2="115" stroke-width="2"/>
        </g>
        <path d="M510 58 l16 26 h-32 z" fill="${accentColor}"/>`,
      drone: `
        <polygon points="70,294 185,180 300,294" fill="rgba(15,31,61,0.5)"/>
        <rect x="210" y="135" width="170" height="159" fill="rgba(15,31,61,0.45)" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
        <circle cx="300" cy="135" r="78" fill="none" stroke="${accentColor}" stroke-width="2" stroke-dasharray="8 8" opacity="0.65"/>
        <circle cx="300" cy="135" r="118" fill="none" stroke="${accentColor}" stroke-width="1.5" stroke-dasharray="4 10" opacity="0.35"/>`,
      structural: `
        <g stroke="${accentColor}" stroke-width="6" fill="none">
          <line x1="80" y1="294" x2="80" y2="90"/><line x1="220" y1="294" x2="220" y2="90"/>
          <line x1="360" y1="294" x2="360" y2="90"/><line x1="500" y1="294" x2="500" y2="90"/>
          <line x1="80" y1="100" x2="500" y2="100"/><line x1="80" y1="175" x2="500" y2="175"/>
          <line x1="80" y1="245" x2="500" y2="245"/>
        </g>
        <g stroke="rgba(255,255,255,0.45)" stroke-width="2.5">
          <line x1="80" y1="175" x2="220" y2="100"/><line x1="220" y1="245" x2="360" y2="175"/>
          <line x1="360" y1="175" x2="500" y2="100"/>
        </g>`,
      electrical: `
        <g stroke="${accentColor}" stroke-width="5" fill="none" stroke-linecap="round">
          <polyline points="110,294 110,120 230,120 230,85"/>
          <polyline points="175,294 175,165 340,165 340,105"/>
          <polyline points="420,294 420,140 500,140"/>
        </g>
        <rect x="255" y="190" width="90" height="75" rx="6" fill="rgba(15,31,61,0.7)" stroke="${accentColor}" stroke-width="3"/>
        <polygon points="303,205 288,230 301,230 296,252 314,224 301,224" fill="${accentColor}"/>`,
      survey: `
        <g stroke="rgba(255,255,255,0.22)" stroke-width="1.5" fill="none">
          <ellipse cx="300" cy="240" rx="220" ry="50"/>
          <ellipse cx="300" cy="240" rx="150" ry="34"/>
          <ellipse cx="300" cy="240" rx="80" ry="18"/>
        </g>
        <g stroke="${accentColor}" stroke-width="4" stroke-linecap="round">
          <line x1="260" y1="130" x2="225" y2="235"/><line x1="260" y1="130" x2="295" y2="235"/>
          <line x1="260" y1="130" x2="260" y2="245"/>
          <rect x="242" y="102" width="36" height="24" rx="4" fill="${accentColor}"/>
          <line x1="278" y1="114" x2="430" y2="114" stroke-dasharray="6 6" stroke-width="2.5"/>
          <circle cx="430" cy="114" r="7" fill="${accentColor}"/>
        </g>`,
      bridge: `
        <g stroke="${accentColor}" stroke-width="5" fill="none">
          <path d="M40 245 Q175 110 300 245 Q425 110 560 245"/>
          <line x1="30" y1="245" x2="570" y2="245"/>
          <line x1="170" y1="178" x2="170" y2="245" stroke-width="3"/>
          <line x1="300" y1="245" x2="300" y2="294" stroke-width="8"/>
          <line x1="430" y1="178" x2="430" y2="245" stroke-width="3"/>
        </g>
        <rect x="0" y="268" width="600" height="26" fill="rgba(56,189,248,0.22)"/>`,
    };

    const badge = isVideo
      ? `<circle cx="300" cy="135" r="34" fill="#0f1f3d" opacity="0.72" stroke="${accentColor}" stroke-width="3"/>
         <polygon points="291,117 322,135 291,153" fill="#ffffff" opacity="0.95"/>`
      : "";

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 340">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${bgStart}"/>
            <stop offset="100%" stop-color="${bgEnd}"/>
          </linearGradient>
        </defs>
        <rect width="600" height="340" fill="url(#g)"/>
        <g stroke="rgba(255,255,255,0.07)" stroke-width="1">
          <line x1="0" y1="80" x2="600" y2="80"/><line x1="0" y1="160" x2="600" y2="160"/>
          <line x1="0" y1="240" x2="600" y2="240"/><line x1="150" y1="0" x2="150" y2="340"/>
          <line x1="300" y1="0" x2="300" y2="340"/><line x1="450" y1="0" x2="450" y2="340"/>
        </g>
        ${artwork[scene] || artwork.structural}
        <rect x="0" y="294" width="600" height="46" fill="#0f1f3d" opacity="0.9"/>
        <rect x="0" y="294" width="600" height="4" fill="${accentColor}"/>
        ${badge}
        <text x="24" y="317" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">${title}</text>
        <text x="24" y="333" fill="#cbd5e1" font-family="Segoe UI, Arial, sans-serif" font-size="11">${subtitle}</text>
      </svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg.trim());
  }

  // Seed users matching database/schema.sql
  function buildSeedUsers() {
    return [
      { UserID: 1, FullName: "Sarah Mitchell", Email: "sarah.mitchell@sitesnap.example", Role: "Project Manager" },
      { UserID: 2, FullName: "Daniel O'Connor", Email: "daniel.oconnor@sitesnap.example", Role: "Site Engineer" },
      { UserID: 3, FullName: "Priya Patel", Email: "priya.patel@sitesnap.example", Role: "Safety Officer" },
      { UserID: 4, FullName: "James Campbell", Email: "james.campbell@sitesnap.example", Role: "Project Manager" },
    ];
  }

  function loadMockUsers() {
    try {
      const raw = localStorage.getItem(USERS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.warn("Could not read users from localStorage:", err);
    }
    const seeded = buildSeedUsers();
    saveMockUsers(seeded);
    return seeded;
  }

  function saveMockUsers(users) {
    try {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    } catch (err) {
      console.warn("Could not save users to localStorage:", err);
    }
  }

  // Projects matching database/schema.sql
  const MOCK_PROJECTS = [
    {
      ProjectID: 1,
      ProjectName: "Riverside Commercial Complex",
      Location: "Belfast Harbour, BT3",
      ProjectStatus: "Active",
      ManagerName: "Sarah Mitchell",
    },
    {
      ProjectID: 2,
      ProjectName: "Greenfield Residential Tower",
      Location: "Derry/Londonderry, BT48",
      ProjectStatus: "Active",
      ManagerName: "James Campbell",
    },
    {
      ProjectID: 3,
      ProjectName: "Central Business Park",
      Location: "Lisburn Road, BT9",
      ProjectStatus: "Planning",
      ManagerName: "Sarah Mitchell",
    },
    {
      ProjectID: 4,
      ProjectName: "Harbour View Bridge Upgrade",
      Location: "Bangor Quay, BT20",
      ProjectStatus: "Completed",
      ManagerName: "James Campbell",
    },
  ];

  // Seed media assets matching database/schema.sql
  function buildSeedAssets() {
    return [
      {
        MediaID: 1,
        UserID: 2,
        UploadedBy: "Daniel O'Connor",
        ProjectID: 1,
        ProjectName: "Riverside Commercial Complex",
        FileName: "riverside_foundation_pour_01.jpg",
        MediaType: "image",
        BlobURL: `${cfg.BLOB_CONTAINER_BASE_URL}/riverside_foundation_pour_01.jpg`,
        PreviewURL: "images/riverside_foundation_pour_01.jpg",
        UploadDate: "2026-11-18T09:15:00Z",
        Category: "Foundation",
        Notes: "North wing concrete pour completed ahead of schedule; slump test passed.",
      },
      {
        MediaID: 2,
        UserID: 3,
        UploadedBy: "Priya Patel",
        ProjectID: 1,
        ProjectName: "Riverside Commercial Complex",
        FileName: "riverside_scaffolding_audit.jpg",
        MediaType: "image",
        BlobURL: `${cfg.BLOB_CONTAINER_BASE_URL}/riverside_scaffolding_audit.jpg`,
        PreviewURL: "images/riverside_scaffolding_audit.jpg",
        UploadDate: "2026-11-22T14:40:00Z",
        Category: "Safety",
        Notes: "Weekly edge protection and harness anchor check passed on floors 1–3.",
      },
      {
        MediaID: 3,
        UserID: 2,
        UploadedBy: "Daniel O'Connor",
        ProjectID: 1,
        ProjectName: "Riverside Commercial Complex",
        FileName: "riverside_drone_overview.mp4",
        MediaType: "video",
        BlobURL: `${cfg.BLOB_CONTAINER_BASE_URL}/riverside_drone_overview.mp4`,
        PreviewURL: "images/riverside_drone_overview.jpg",
        UploadDate: "2026-12-01T11:05:00Z",
        Category: "Drone Inspection",
        Notes: "Monthly aerial flyover capturing steel frame erection progress.",
      },
      {
        MediaID: 4,
        UserID: 2,
        UploadedBy: "Daniel O'Connor",
        ProjectID: 2,
        ProjectName: "Greenfield Residential Tower",
        FileName: "greenfield_steel_beams_l4.jpg",
        MediaType: "image",
        BlobURL: `${cfg.BLOB_CONTAINER_BASE_URL}/greenfield_steel_beams_l4.jpg`,
        PreviewURL: "images/greenfield_steel_beams_l4.jpg",
        UploadDate: "2026-12-04T08:50:00Z",
        Category: "Structural",
        Notes: "Level 4 primary steel girders bolted and torqued to specification.",
      },
      {
        MediaID: 5,
        UserID: 3,
        UploadedBy: "Priya Patel",
        ProjectID: 2,
        ProjectName: "Greenfield Residential Tower",
        FileName: "greenfield_electrical_riser.jpg",
        MediaType: "image",
        BlobURL: `${cfg.BLOB_CONTAINER_BASE_URL}/greenfield_electrical_riser.jpg`,
        PreviewURL: "images/greenfield_electrical_riser.jpg",
        UploadDate: "2026-12-10T16:20:00Z",
        Category: "Electrical",
        Notes: "Main distribution conduit installed inside core B riser shaft.",
      },
      {
        MediaID: 6,
        UserID: 1,
        UploadedBy: "Sarah Mitchell",
        ProjectID: 3,
        ProjectName: "Central Business Park",
        FileName: "central_park_site_survey.jpg",
        MediaType: "image",
        BlobURL: `${cfg.BLOB_CONTAINER_BASE_URL}/central_park_site_survey.jpg`,
        PreviewURL: "images/central_park_site_survey.jpg",
        UploadDate: "2026-12-14T10:30:00Z",
        Category: "Foundation",
        Notes: "Pre-excavation boundary pegs verified against CAD survey drawings.",
      },
      {
        MediaID: 7,
        UserID: 4,
        UploadedBy: "James Campbell",
        ProjectID: 4,
        ProjectName: "Harbour View Bridge Upgrade",
        FileName: "harbour_bridge_final_coat.jpg",
        MediaType: "image",
        BlobURL: `${cfg.BLOB_CONTAINER_BASE_URL}/harbour_bridge_final_coat.jpg`,
        PreviewURL: "images/harbour_bridge_final_coat.jpg",
        UploadDate: "2026-12-19T13:10:00Z",
        Category: "Finishing",
        Notes: "Anti-corrosion marine paint finish complete; ready for client handover.",
      },
    ];
  }

  function loadMockAssets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (err) {
      console.warn("Could not read localStorage mock data:", err);
    }
    const seeded = buildSeedAssets();
    saveMockAssets(seeded);
    return seeded;
  }

  function saveMockAssets(assets) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(assets));
    } catch (err) {
      console.warn("localStorage quota exceeded; keeping changes in memory for this session.", err);
    }
  }

  function appendQueryParam(url, key, value) {
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const base64 = result.includes(",") ? result.split(",")[1] : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error("Failed to read file contents."));
      reader.readAsDataURL(file);
    });
  }

  function readAsDataUrl(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  function normalizeFilenameLocal(name) {
    const parts = name.split(".");
    const ext = parts.length > 1 ? parts.pop().toLowerCase() : "jpg";
    const stem = parts
      .join("_")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "sitesnap_media";
    const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
    return `${stem}_${stamp}.${ext}`;
  }

  function getProjectById(projectId) {
    return MOCK_PROJECTS.find((p) => p.ProjectID === Number(projectId));
  }

  // Expose clean API namespace
  window.SiteSnapAPI = {
    getProjects() {
      return [...MOCK_PROJECTS];
    },

    getUsers() {
      return loadMockUsers();
    },

    addUser({ FullName, Email, Role }) {
      const users = loadMockUsers();
      const cleanedEmail = Email.trim().toLowerCase();
      if (users.some((u) => u.Email.toLowerCase() === cleanedEmail)) {
        throw new Error(`A team member with email "${cleanedEmail}" already exists.`);
      }
      const nextId = users.reduce((m, u) => Math.max(m, Number(u.UserID) || 0), 0) + 1;
      const newUser = {
        UserID: nextId,
        FullName: FullName.trim(),
        Email: cleanedEmail,
        Role,
      };
      users.push(newUser);
      saveMockUsers(users);
      return newUser;
    },

    updateUserRole(userId, newRole) {
      const users = loadMockUsers();
      const idx = users.findIndex((u) => Number(u.UserID) === Number(userId));
      if (idx === -1) throw new Error(`User #${userId} not found.`);
      users[idx] = { ...users[idx], Role: newRole };
      saveMockUsers(users);
      return users[idx];
    },

    resetMockData() {
      const seeded = buildSeedAssets();
      saveMockAssets(seeded);
      saveMockUsers(buildSeedUsers());
      return seeded;
    },

    /**
     * Calls Python Azure Function POST /api/validate-upload
     * (or mirrors its exact rules locally when USE_MOCK_MODE is true).
     */
    async validateUploadMetadata(payload) {
      const fnUrlMissing =
        !cfg.AZURE_FUNCTION_VALIDATE_URL || cfg.AZURE_FUNCTION_VALIDATE_URL.includes("<YOUR_");
      if (cfg.USE_MOCK_MODE || fnUrlMissing) {
        const allowedExt = ["jpg", "jpeg", "png", "mp4"];
        const errors = [];
        const ext = (payload.fileName.split(".").pop() || "").toLowerCase();
        const isVideo = ext === "mp4";

        if (!payload.fileName || !allowedExt.includes(ext)) {
          errors.push(`Unsupported file type '.${ext}'. Allowed: jpg, jpeg, png, mp4.`);
        }
        const maxMb = isVideo ? 50 : 10;
        if (!payload.fileSizeBytes || payload.fileSizeBytes > maxMb * 1024 * 1024) {
          errors.push(`File exceeds the ${maxMb} MB limit for ${isVideo ? "video" : "image"} files.`);
        }
        if (!payload.projectId) {
          errors.push("Please select a construction project.");
        }
        if ((payload.notes || "").length > 500) {
          errors.push("Milestone note must not exceed 500 characters.");
        }

        if (errors.length) {
          return { valid: false, errors };
        }
        return {
          valid: true,
          message: "Validated locally (Mock Mode mirrors Azure Function rules).",
          normalized: {
            fileName: normalizeFilenameLocal(payload.fileName),
            mediaType: isVideo ? "video" : "image",
            category: payload.category,
            projectId: Number(payload.projectId),
            notes: (payload.notes || "").trim(),
          },
        };
      }

      const res = await fetch(cfg.AZURE_FUNCTION_VALIDATE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return { valid: false, errors: data.errors || ["Validation failed."] };
      }
      return data;
    },

    /**
     * CIA — Create Individual Asset (POST)
     */
    async createAsset({ file, normalized }) {
      const project = getProjectById(normalized.projectId);

      if (cfg.USE_MOCK_MODE) {
        const assets = loadMockAssets();
        const nextId = assets.reduce((m, a) => Math.max(m, Number(a.MediaID) || 0), 0) + 1;

        let previewUrl = "";
        if (normalized.mediaType === "image" && file.size < 2.5 * 1024 * 1024) {
          previewUrl = await readAsDataUrl(file);
        } else if (normalized.mediaType === "video") {
          previewUrl = makeSceneThumb(
            "drone",
            normalized.fileName.slice(0, 32),
            `${project ? project.ProjectName : "Site"} • Uploaded Video`,
            "#f59e0b",
            "#0f172a",
            "#312e81",
            true
          );
        } else {
          previewUrl = makeSceneThumb(
            "structural",
            normalized.fileName.slice(0, 32),
            `${project ? project.ProjectName : "Site"} • Uploaded Photo`,
            "#f59e0b",
            "#1e3a5f",
            "#334155",
            false
          );
        }

        const newAsset = {
          MediaID: nextId,
          UserID: cfg.CURRENT_USER.UserID,
          UploadedBy: cfg.CURRENT_USER.FullName,
          ProjectID: normalized.projectId,
          ProjectName: project ? project.ProjectName : `Project ${normalized.projectId}`,
          FileName: normalized.fileName,
          MediaType: normalized.mediaType,
          BlobURL: `${cfg.BLOB_CONTAINER_BASE_URL}/${normalized.fileName}`,
          PreviewURL: previewUrl,
          UploadDate: new Date().toISOString(),
          Category: normalized.category,
          Notes: normalized.notes,
        };

        assets.unshift(newAsset);
        saveMockAssets(assets);
        return newAsset;
      }

      const fileContentBase64 = await fileToBase64(file);
      const res = await fetch(cfg.CIA_POST_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: cfg.CURRENT_USER.UserID,
          projectId: normalized.projectId,
          fileName: normalized.fileName,
          mediaType: normalized.mediaType,
          category: normalized.category,
          notes: normalized.notes,
          fileContentBase64,
        }),
      });
      if (!res.ok) {
        throw new Error(`Upload failed (HTTP ${res.status}). Check CIA_POST_URL in config.js.`);
      }
      return res.json();
    },

    /**
     * RAA — Retrieve All Assets (GET)
     */
    async getAllAssets() {
      if (cfg.USE_MOCK_MODE) {
        return loadMockAssets().sort(
          (a, b) => new Date(b.UploadDate) - new Date(a.UploadDate)
        );
      }

      const res = await fetch(cfg.RAA_GET_ALL_URL, { method: "GET" });
      if (!res.ok) {
        throw new Error(`Could not fetch media assets (HTTP ${res.status}). Check RAA_GET_ALL_URL.`);
      }
      const data = await res.json();
      return Array.isArray(data) ? data : data.value || data.resultsets?.Table1 || [];
    },

    /**
     * RIA — Retrieve Individual Asset (GET by ID)
     */
    async getAssetById(mediaId) {
      if (cfg.USE_MOCK_MODE) {
        const found = loadMockAssets().find((a) => Number(a.MediaID) === Number(mediaId));
        if (!found) throw new Error(`Media asset #${mediaId} not found.`);
        return found;
      }

      const url = appendQueryParam(cfg.RIA_GET_ONE_URL, "id", mediaId);
      const res = await fetch(url, { method: "GET" });
      if (!res.ok) {
        throw new Error(`Could not load asset #${mediaId} (HTTP ${res.status}).`);
      }
      return res.json();
    },

    /**
     * UIA — Update Individual Asset (PUT)
     */
    async updateAsset({ MediaID, ProjectID, Category, Notes }) {
      const project = getProjectById(ProjectID);

      if (cfg.USE_MOCK_MODE) {
        const assets = loadMockAssets();
        const idx = assets.findIndex((a) => Number(a.MediaID) === Number(MediaID));
        if (idx === -1) throw new Error(`Media asset #${MediaID} not found.`);
        assets[idx] = {
          ...assets[idx],
          ProjectID: Number(ProjectID),
          ProjectName: project ? project.ProjectName : assets[idx].ProjectName,
          Category,
          Notes: (Notes || "").trim(),
        };
        saveMockAssets(assets);
        return assets[idx];
      }

      const res = await fetch(cfg.UIA_PUT_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          MediaID: Number(MediaID),
          ProjectID: Number(ProjectID),
          Category,
          Notes: (Notes || "").trim(),
        }),
      });
      if (!res.ok) {
        throw new Error(`Update failed (HTTP ${res.status}). Check UIA_PUT_URL.`);
      }
      return res.json();
    },

    /**
     * DIA — Delete Individual Asset (DELETE)
     */
    async deleteAsset(mediaId) {
      if (cfg.USE_MOCK_MODE) {
        const assets = loadMockAssets();
        const filtered = assets.filter((a) => Number(a.MediaID) !== Number(mediaId));
        saveMockAssets(filtered);
        return { deleted: true, MediaID: Number(mediaId) };
      }

      const url = appendQueryParam(cfg.DIA_DELETE_URL, "id", mediaId);
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) {
        throw new Error(`Delete failed (HTTP ${res.status}). Check DIA_DELETE_URL.`);
      }
      return { deleted: true, MediaID: Number(mediaId) };
    },

    /**
     * Advanced Feature 2: Azure AI Translator helper (Lab 12 pattern)
     */
    async translateText(text, targetLang) {
      const key = String(cfg.TRANSLATOR_API_KEY || "").trim();
      const keyIsPlaceholder =
        !key || key.startsWith("<") || key.startsWith("PASTE_") || key.includes("<YOUR_");
      if (cfg.USE_MOCK_MODE || keyIsPlaceholder) {
        const labels = { fr: "FR", es: "ES", de: "DE", pl: "PL" };
        return `[Mock ${labels[targetLang] || targetLang.toUpperCase()} preview] ${text} — Paste your Azure AI Translator KEY 1 into config.js for live translation.`;
      }

      const base = String(cfg.TRANSLATOR_API_URL || "")
        .trim()
        .replace(/\/+$/, "")
        .replace(/\/translate$/i, "");
      const url = `${base}/translate?api-version=3.0&to=${encodeURIComponent(targetLang)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Ocp-Apim-Subscription-Key": key,
          "Ocp-Apim-Subscription-Region": String(cfg.TRANSLATOR_REGION || "").trim(),
        },
        body: JSON.stringify([{ text }]),
      });
      if (!res.ok) {
        throw new Error(`Translation failed (HTTP ${res.status}).`);
      }
      const data = await res.json();
      return data[0]?.translations?.[0]?.text || text;
    },
  };
})();
