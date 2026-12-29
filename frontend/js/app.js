/**
 * SiteSnap — Frontend UI & Application State Controller
 * Handles navigation, KPI counters, project cards, search/filter gallery,
 * Upload Media modal, Media Details (view/edit/delete) modal, and toasts.
 */

(function () {
  const api = window.SiteSnapAPI;
  const cfg = window.SITESNAP_CONFIG;

  // Application state
  const state = {
    projects: [],
    assets: [],
    users: [],
    selectedProjectId: "all",
    selectedCategory: "all",
    selectedType: "all",
    searchQuery: "",
    activeView: "dashboard",
    selectedFile: null,
    previewObjectUrl: null,
  };

  // Must match dbo.USERS CK_USERS_Role constraint in database/schema.sql
  const ROLE_OPTIONS = [
    "Project Manager",
    "Site Engineer",
    "Supervisor",
    "Contractor",
    "Safety Officer",
    "Client Viewer",
    "Admin",
  ];

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function showToast(message, variant = "info") {
    const container = $("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${variant}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3800);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function statusBadgeClass(status) {
    if (status === "Active") return "badge badge-active";
    if (status === "Planning") return "badge badge-planning";
    return "badge badge-completed";
  }

  // Initialization
  function initModeBadge() {
    const indicator = $("modeIndicator");
    const text = $("modeIndicatorText");
    if (cfg.USE_MOCK_MODE) {
      indicator.classList.remove("live");
      text.textContent = "Mock Mode (Local)";
    } else {
      indicator.classList.add("live");
      text.textContent = "Live Azure APIs";
    }
  }

  function populateProjectDropdowns() {
    const optionsHtml = state.projects
      .map((p) => `<option value="${escapeHtml(p.ProjectID)}">${escapeHtml(p.ProjectName)}</option>`)
      .join("");

    $("filterProject").innerHTML = `<option value="all">All Projects</option>${optionsHtml}`;
    $("uploadProject").innerHTML = optionsHtml;
    $("editProject").innerHTML = optionsHtml;
  }

  function renderKPIs() {
    const activeCount = state.projects.filter((p) => p.ProjectStatus === "Active").length;
    const planningCount = state.projects.filter((p) => p.ProjectStatus === "Planning").length;
    const completedCount = state.projects.filter((p) => p.ProjectStatus === "Completed").length;
    const totalMedia = state.assets.length;
    const photos = state.assets.filter((a) => a.MediaType === "image").length;
    const videos = state.assets.filter((a) => a.MediaType === "video").length;

    $("kpiProjects").textContent = String(state.projects.length);
    $("kpiProjectsMeta").textContent = `${activeCount} active, ${planningCount} planning, ${completedCount} completed`;
    $("kpiTotalMedia").textContent = String(totalMedia);
    $("kpiPhotos").textContent = String(photos);
    $("kpiVideos").textContent = String(videos);
  }

  function renderTeamAndSettings() {
    const tbody = $("usersTableBody");
    tbody.innerHTML = state.users
      .map(
        (u) => `
          <tr>
            <td><strong>#${u.UserID}</strong></td>
            <td>${escapeHtml(u.FullName)}</td>
            <td>${escapeHtml(u.Email)}</td>
            <td>
              <select class="role-select" data-user-id="${escapeHtml(u.UserID)}" aria-label="Role for ${escapeHtml(u.FullName)}">
                ${ROLE_OPTIONS.map(
          (r) => `<option value="${escapeHtml(r)}" ${u.Role === r ? "selected" : ""}>${escapeHtml(r)}</option>`
        ).join("")}
              </select>
            </td>
          </tr>`
      )
      .join("");

    tbody.querySelectorAll(".role-select").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        try {
          const updated = api.updateUserRole(sel.dataset.userId, e.target.value);
          state.users = api.getUsers();
          showToast(`Updated ${updated.FullName} to ${updated.Role}.`, "success");
        } catch (err) {
          showToast(err.message || "Could not update role.", "error");
        }
      });
    });

    $("settingsApiMode").textContent = cfg.USE_MOCK_MODE ? "Mock Mode (Local Storage)" : "Live Azure Endpoints";
    $("settingsUserCount").textContent = `${state.users.length} ${state.users.length === 1 ? "Member" : "Members"}`;

    const endpoints = [
      ["CIA (POST Create)", cfg.CIA_POST_URL],
      ["RAA (GET All)", cfg.RAA_GET_ALL_URL],
      ["RIA (GET By ID)", cfg.RIA_GET_ONE_URL],
      ["UIA (PUT Update)", cfg.UIA_PUT_URL],
      ["DIA (DELETE)", cfg.DIA_DELETE_URL],
      ["Azure Function Validator", cfg.AZURE_FUNCTION_VALIDATE_URL],
      ["Azure AI Translator", cfg.TRANSLATOR_API_URL],
    ];

    $("endpointStatusList").innerHTML = endpoints
      .map(([label, url]) => {
        const isConfigured = url && !url.includes("<YOUR_");
        const badgeClass = isConfigured ? "badge badge-active" : "badge badge-planning";
        const badgeText = isConfigured ? "Configured" : "Placeholder";
        return `
          <div class="endpoint-row">
            <span><code>${escapeHtml(label)}</code></span>
            <span class="${badgeClass}">${badgeText}</span>
          </div>`;
      })
      .join("");
  }

  function renderProjects() {
    const grid = $("projectsGrid");
    const clearBtn = $("clearProjectFilterBtn");
    clearBtn.hidden = state.selectedProjectId === "all";

    grid.innerHTML = state.projects
      .map((p) => {
        const count = state.assets.filter((a) => Number(a.ProjectID) === p.ProjectID).length;
        const selectedClass = String(p.ProjectID) === String(state.selectedProjectId) ? "selected" : "";
        return `
          <button type="button" class="project-card ${selectedClass}" data-project-id="${escapeHtml(p.ProjectID)}">
            <div class="project-card-top">
              <span class="${statusBadgeClass(p.ProjectStatus)}">${escapeHtml(p.ProjectStatus)}</span>
              <span class="badge badge-outline">${count} ${count === 1 ? "asset" : "assets"}</span>
            </div>
            <h3 class="project-title">${escapeHtml(p.ProjectName)}</h3>
            <div class="project-location">${escapeHtml(p.Location)}</div>
            <div class="project-footer">
              <span>PM: ${escapeHtml(p.ManagerName)}</span>
              <span>Filter &rarr;</span>
            </div>
          </button>`;
      })
      .join("");

    grid.querySelectorAll(".project-card").forEach((card) => {
      card.addEventListener("click", () => {
        const pid = card.dataset.projectId;
        state.selectedProjectId = state.selectedProjectId === pid ? "all" : pid;
        $("filterProject").value = state.selectedProjectId;
        renderProjects();
        renderGallery();
      });
    });
  }

  function getFilteredAssets() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.assets.filter((asset) => {
      if (state.selectedProjectId !== "all" && String(asset.ProjectID) !== String(state.selectedProjectId)) {
        return false;
      }
      if (state.selectedCategory !== "all" && asset.Category !== state.selectedCategory) {
        return false;
      }
      if (state.selectedType !== "all" && asset.MediaType !== state.selectedType) {
        return false;
      }
      if (q) {
        const haystack = [
          asset.FileName,
          asset.Notes,
          asset.Category,
          asset.ProjectName,
          asset.UploadedBy,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function renderGallery() {
    const grid = $("mediaGrid");
    const empty = $("emptyState");
    const summary = $("gallerySummary");
    const filtered = getFilteredAssets();

    summary.textContent =
      filtered.length === state.assets.length
        ? `Showing all ${state.assets.length} site progress assets`
        : `Showing ${filtered.length} of ${state.assets.length} assets`;

    if (filtered.length === 0) {
      grid.innerHTML = "";
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    grid.innerHTML = filtered
      .map((asset) => {
        const thumbUrl = asset.PreviewURL || asset.BlobURL;
        const isVideo = asset.MediaType === "video";
        const isImageThumb =
          String(thumbUrl).startsWith("data:image/") ||
          /\.(jpe?g|png|webp|gif|svg)(\?.*)?$/i.test(String(thumbUrl));
        const useVideoTag = isVideo && !isImageThumb;
        const mediaHtml = useVideoTag
          ? `<video src="${escapeHtml(thumbUrl)}" muted preload="metadata"></video>`
          : `<img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(asset.FileName)}" loading="lazy" />`;

        return `
          <article class="media-card" data-media-id="${escapeHtml(asset.MediaID)}" tabindex="0" role="button" aria-label="View details for ${escapeHtml(asset.FileName)}">
            <div class="media-thumb">
              ${mediaHtml}
              <span class="media-type-pill ${isVideo ? "video" : ""}">${isVideo ? "Video" : "Photo"}</span>
            </div>
            <div class="media-body">
              <div class="media-meta-top">
                <span class="badge">${escapeHtml(asset.Category)}</span>
                <span style="font-size:0.74rem;color:#64748b;">${formatDate(asset.UploadDate)}</span>
              </div>
              <h3 class="media-filename" title="${escapeHtml(asset.FileName)}">${escapeHtml(asset.FileName)}</h3>
              <p class="media-notes">${escapeHtml(asset.Notes || "No milestone note provided.")}</p>
              <div class="media-footer">
                <span>${escapeHtml(asset.ProjectName || `Project #${asset.ProjectID}`)}</span>
                <span style="font-weight:600;color:#0f1f3d;">Details &rarr;</span>
              </div>
            </div>
          </article>`;
      })
      .join("");

    grid.querySelectorAll(".media-card").forEach((card) => {
      const openHandler = () => openDetailsModal(card.dataset.mediaId);
      card.addEventListener("click", openHandler);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openHandler();
        }
      });
    });
  }

  async function refreshAssets() {
    try {
      state.assets = await api.getAllAssets();
      renderKPIs();
      renderProjects();
      renderGallery();
    } catch (err) {
      showToast(err.message || "Failed to load media assets.", "error");
    }
  }

  // Navigation switching
  function switchView(view) {
    state.activeView = view;
    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });

    const projectsSec = $("projectsSection");
    const gallerySec = $("gallerySection");
    const teamSec = $("teamSection");
    const settingsSec = $("settingsSection");
    const kpiSec = document.querySelector(".kpi-grid");

    if (view === "dashboard") {
      $("pageTitle").textContent = "Dashboard";
      $("pageSubtitle").textContent = "Track construction site progress across active builds";
      kpiSec.hidden = false;
      projectsSec.hidden = false;
      gallerySec.hidden = false;
      teamSec.hidden = true;
      settingsSec.hidden = true;
    } else if (view === "projects") {
      $("pageTitle").textContent = "Projects";
      $("pageSubtitle").textContent = "Select any active site to inspect its uploaded progress media";
      kpiSec.hidden = false;
      projectsSec.hidden = false;
      gallerySec.hidden = false;
      teamSec.hidden = true;
      settingsSec.hidden = true;
      projectsSec.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (view === "gallery") {
      $("pageTitle").textContent = "Media Gallery";
      $("pageSubtitle").textContent = "Search, filter, update, and manage uploaded photos and videos";
      kpiSec.hidden = false;
      projectsSec.hidden = true;
      gallerySec.hidden = false;
      teamSec.hidden = true;
      settingsSec.hidden = true;
    } else if (view === "team") {
      $("pageTitle").textContent = "Team & Settings";
      $("pageSubtitle").textContent = "Manage construction team roles and platform API configuration";
      kpiSec.hidden = true;
      projectsSec.hidden = true;
      gallerySec.hidden = true;
      teamSec.hidden = false;
      settingsSec.hidden = false;
      renderTeamAndSettings();
    }

    // Close mobile sidebar
    $("sidebar").classList.remove("open");
    $("sidebarOverlay").classList.remove("open");
  }

  // Modals
  function openModal(id) {
    $(id).hidden = false;
  }

  function closeModal(id) {
    $(id).hidden = true;
  }

  function revokePreviewObjectUrl() {
    if (state.previewObjectUrl) {
      URL.revokeObjectURL(state.previewObjectUrl);
      state.previewObjectUrl = null;
    }
  }

  function resetUploadForm() {
    revokePreviewObjectUrl();
    $("uploadForm").reset();
    state.selectedFile = null;
    $("uploadPreviewContainer").hidden = true;
    $("uploadPreviewContainer").innerHTML = "";
    $("dropzonePrompt").hidden = false;
    $("noteCharCount").textContent = "0";
    const banner = $("uploadValidationMsg");
    banner.hidden = true;
    banner.className = "validation-banner";
    banner.textContent = "";
  }

  function openUploadModal() {
    resetUploadForm();
    if (state.selectedProjectId !== "all") {
      $("uploadProject").value = state.selectedProjectId;
    }
    openModal("uploadModal");
  }

  function handleSelectedFile(file) {
    revokePreviewObjectUrl();
    state.selectedFile = file || null;
    const preview = $("uploadPreviewContainer");
    const prompt = $("dropzonePrompt");

    if (!file) {
      preview.hidden = true;
      prompt.hidden = false;
      return;
    }

    prompt.hidden = true;
    preview.hidden = false;
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    const objectUrl = URL.createObjectURL(file);
    state.previewObjectUrl = objectUrl;

    if (file.type.startsWith("video/")) {
      preview.innerHTML = `<video src="${objectUrl}" controls muted></video><div><strong>${escapeHtml(file.name)}</strong> (${sizeMb} MB)</div>`;
    } else {
      preview.innerHTML = `<img src="${objectUrl}" alt="Selected preview" /><div><strong>${escapeHtml(file.name)}</strong> (${sizeMb} MB)</div>`;
    }
  }

  async function handleUploadSubmit(e) {
    e.preventDefault();
    const banner = $("uploadValidationMsg");
    const submitBtn = $("submitUploadBtn");

    if (!state.selectedFile) {
      banner.hidden = false;
      banner.className = "validation-banner";
      banner.textContent = "Please choose a JPG, PNG, or MP4 file before uploading.";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Validating...";

    try {
      const payload = {
        fileName: state.selectedFile.name,
        fileSizeBytes: state.selectedFile.size,
        projectId: Number($("uploadProject").value),
        category: $("uploadCategory").value,
        notes: $("uploadNotes").value.trim(),
      };

      // Step 1: Validate via Python Azure Function (or local mirror)
      const validation = await api.validateUploadMetadata(payload);
      if (!validation.valid) {
        banner.hidden = false;
        banner.className = "validation-banner";
        banner.innerHTML = validation.errors.map((err) => `<div>&bull; ${escapeHtml(err)}</div>`).join("");
        return;
      }

      banner.hidden = false;
      banner.className = "validation-banner ok";
      banner.textContent = validation.message || "Validation passed! Uploading...";
      submitBtn.textContent = "Uploading...";

      // Step 2: Create asset via CIA Logic App (or mock localStorage)
      const created = await api.createAsset({
        file: state.selectedFile,
        normalized: validation.normalized,
      });

      closeModal("uploadModal");
      showToast(`Uploaded "${created.FileName}" successfully.`, "success");
      await refreshAssets();
    } catch (err) {
      banner.hidden = false;
      banner.className = "validation-banner";
      banner.textContent = err.message || "Upload failed. Please try again.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Validate & Upload";
    }
  }

  // Details Modal (RIA -> UIA -> DIA)
  async function openDetailsModal(mediaId) {
    try {
      const asset = await api.getAssetById(mediaId);
      $("editMediaId").value = asset.MediaID;
      $("detailsModalTitle").textContent = asset.FileName;
      $("detailsSubtitle").textContent = `Asset ID #${asset.MediaID} • ${asset.ProjectName || `Project ${asset.ProjectID}`}`;

      const isVideo = asset.MediaType === "video";
      const badge = $("detailTypeBadge");
      badge.textContent = isVideo ? "Video (MP4)" : "Photo";
      badge.className = isVideo ? "badge badge-video" : "badge";

      $("detailDateBadge").textContent = `Uploaded ${formatDate(asset.UploadDate)}`;
      $("detailFileName").textContent = asset.FileName;
      $("detailUploadedBy").textContent = asset.UploadedBy || `User #${asset.UserID}`;

      const blobLink = $("detailBlobUrl");
      blobLink.textContent = asset.BlobURL;
      blobLink.href = asset.BlobURL;

      $("editProject").value = String(asset.ProjectID);
      $("editCategory").value = asset.Category;
      $("editNotes").value = asset.Notes || "";

      const translateOut = $("detailTranslateOutput");
      translateOut.hidden = true;
      translateOut.textContent = "";

      const previewUrl = asset.PreviewURL || asset.BlobURL;
      const isImageThumb =
        String(previewUrl).startsWith("data:image/") ||
        /\.(jpe?g|png|webp|gif|svg)(\?.*)?$/i.test(String(previewUrl));
      const useVideoTag = isVideo && !isImageThumb;
      $("detailsPreview").innerHTML = useVideoTag
        ? `<video src="${escapeHtml(previewUrl)}" controls></video>`
        : `<img src="${escapeHtml(previewUrl)}" alt="${escapeHtml(asset.FileName)}" />`;

      openModal("detailsModal");
    } catch (err) {
      showToast(err.message || "Could not load asset details.", "error");
    }
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    const saveBtn = $("saveEditBtn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
      await api.updateAsset({
        MediaID: Number($("editMediaId").value),
        ProjectID: Number($("editProject").value),
        Category: $("editCategory").value,
        Notes: $("editNotes").value,
      });
      closeModal("detailsModal");
      showToast("Media metadata updated.", "success");
      await refreshAssets();
    } catch (err) {
      showToast(err.message || "Failed to update asset.", "error");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save Changes";
    }
  }

  async function handleDeleteAsset() {
    const mediaId = $("editMediaId").value;
    const fileName = $("detailFileName").textContent;
    if (!window.confirm(`Permanently delete "${fileName}" from SiteSnap?`)) {
      return;
    }

    const delBtn = $("deleteAssetBtn");
    delBtn.disabled = true;
    try {
      await api.deleteAsset(mediaId);
      closeModal("detailsModal");
      showToast(`Deleted "${fileName}".`, "success");
      await refreshAssets();
    } catch (err) {
      showToast(err.message || "Failed to delete asset.", "error");
    } finally {
      delBtn.disabled = false;
    }
  }

  // Bind all events
  function bindEvents() {
    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    $("topUploadBtn").addEventListener("click", openUploadModal);
    $("sidebarUploadBtn").addEventListener("click", openUploadModal);
    $("emptyUploadBtn").addEventListener("click", openUploadModal);

    $("menuToggle").addEventListener("click", () => {
      $("sidebar").classList.toggle("open");
      $("sidebarOverlay").classList.toggle("open");
    });
    $("sidebarOverlay").addEventListener("click", () => {
      $("sidebar").classList.remove("open");
      $("sidebarOverlay").classList.remove("open");
    });

    $("globalSearch").addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderGallery();
    });

    $("filterProject").addEventListener("change", (e) => {
      state.selectedProjectId = e.target.value;
      renderProjects();
      renderGallery();
    });

    $("clearProjectFilterBtn").addEventListener("click", () => {
      state.selectedProjectId = "all";
      $("filterProject").value = "all";
      renderProjects();
      renderGallery();
    });

    $("filterCategory").addEventListener("change", (e) => {
      state.selectedCategory = e.target.value;
      renderGallery();
    });

    $("filterType").addEventListener("change", (e) => {
      state.selectedType = e.target.value;
      renderGallery();
    });

    function handleResetDemo() {
      if (!cfg.USE_MOCK_MODE) {
        showToast("Demo reset is only available in Mock Mode.", "info");
        return;
      }
      state.assets = api.resetMockData();
      state.users = api.getUsers();
      state.selectedProjectId = "all";
      state.selectedCategory = "all";
      state.selectedType = "all";
      state.searchQuery = "";
      $("filterProject").value = "all";
      $("filterCategory").value = "all";
      $("filterType").value = "all";
      $("globalSearch").value = "";
      renderKPIs();
      renderProjects();
      renderGallery();
      renderTeamAndSettings();
      showToast("Demo dataset restored to initial seed data.", "success");
    }

    $("resetDemoBtn").addEventListener("click", handleResetDemo);
    $("settingsResetBtn").addEventListener("click", handleResetDemo);

    $("addUserForm").addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        const added = api.addUser({
          FullName: $("newUserName").value,
          Email: $("newUserEmail").value,
          Role: $("newUserRole").value,
        });
        state.users = api.getUsers();
        $("addUserForm").reset();
        $("newUserRole").value = "Site Engineer";
        renderTeamAndSettings();
        showToast(`Added ${added.FullName} (${added.Role}).`, "success");
      } catch (err) {
        showToast(err.message || "Could not add team member.", "error");
      }
    });

    // Modal close buttons & backdrop clicks
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });

    // Upload file picker & drag-drop
    const fileInput = $("uploadFile");
    const dropzone = $("dropzone");
    fileInput.addEventListener("change", () => handleSelectedFile(fileInput.files[0]));
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      if (e.dataTransfer.files.length) {
        fileInput.files = e.dataTransfer.files;
        handleSelectedFile(e.dataTransfer.files[0]);
      }
    });

    $("uploadNotes").addEventListener("input", (e) => {
      $("noteCharCount").textContent = String(e.target.value.length);
    });

    $("uploadForm").addEventListener("submit", handleUploadSubmit);
    $("editForm").addEventListener("submit", handleEditSubmit);
    $("deleteAssetBtn").addEventListener("click", handleDeleteAsset);

    // Advanced Feature 2: Azure AI Translator inside Media Details modal (Lab 12)
    $("detailTranslateBtn").addEventListener("click", async () => {
      const noteText = $("editNotes").value.trim();
      const targetLang = $("detailTranslateLang").value;
      const out = $("detailTranslateOutput");
      const btn = $("detailTranslateBtn");
      if (!noteText) {
        out.hidden = false;
        out.textContent = "Enter a milestone note before translating.";
        return;
      }
      btn.disabled = true;
      out.hidden = false;
      out.textContent = "Translating...";
      try {
        out.textContent = await api.translateText(noteText, targetLang);
      } catch (err) {
        out.textContent = err.message || "Translation unavailable.";
      } finally {
        btn.disabled = false;
      }
    });
  }

  // Bootstrap
  async function init() {
    initModeBadge();
    state.projects = api.getProjects();
    state.users = api.getUsers();
    populateProjectDropdowns();
    bindEvents();
    await refreshAssets();
    renderTeamAndSettings();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
