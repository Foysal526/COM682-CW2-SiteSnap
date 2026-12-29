"""
SiteSnap - Python Azure Function (v2 programming model)
Module: COM682 Cloud Native Development - Coursework 2 (Lab 7 pattern)

Endpoints:
  - GET  /api/health          : Simple health check for uptime/demo verification
  - POST /api/validate-upload : Validates file type, size, and metadata before
                                uploading binary media to Azure Blob Storage
"""

import json
import logging
import re
from datetime import datetime, timezone
import azure.functions as func

app = func.FunctionApp(http_auth_level=func.AuthLevel.FUNCTION)

# Allowed configuration constants
ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "mp4"}
ALLOWED_CATEGORIES = {
    "Foundation",
    "Structural",
    "Electrical",
    "Safety",
    "Roofing",
    "Finishing",
    "Drone Inspection",
}
MAX_IMAGE_SIZE_MB = 10
MAX_VIDEO_SIZE_MB = 50


def _json_response(payload: dict, status_code: int = 200) -> func.HttpResponse:
    """Helper to return a JSON HTTP response with CORS-friendly headers."""
    return func.HttpResponse(
        body=json.dumps(payload),
        status_code=status_code,
        mimetype="application/json",
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        },
    )


def _normalize_filename(filename: str) -> str:
    """Sanitise filename to safe lowercase ASCII characters for Blob Storage."""
    parts = filename.rsplit(".", 1)
    stem = parts[0] if len(parts) > 1 else filename
    ext = parts[1].lower() if len(parts) > 1 else ""
    safe_stem = re.sub(r"[^a-zA-Z0-9_-]+", "_", stem).strip("_").lower()
    if not safe_stem:
        safe_stem = "sitesnap_media"
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    return f"{safe_stem}_{timestamp}.{ext}" if ext else f"{safe_stem}_{timestamp}"


def _normalize_category(category: str) -> str:
    """Match category case-insensitively to canonical SiteSnap categories."""
    cleaned = category.strip().lower()
    for allowed in ALLOWED_CATEGORIES:
        if allowed.lower() == cleaned:
            return allowed
    return ""


@app.route(route="health", methods=["GET"])
def health_check(req: func.HttpRequest) -> func.HttpResponse:
    """GET /api/health - Returns service health status."""
    logging.info("SiteSnap health check requested.")
    return _json_response(
        {
            "status": "healthy",
            "service": "SiteSnap Upload Validator",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "allowedExtensions": sorted(ALLOWED_EXTENSIONS),
            "maxImageSizeMB": MAX_IMAGE_SIZE_MB,
            "maxVideoSizeMB": MAX_VIDEO_SIZE_MB,
        },
        status_code=200,
    )


@app.route(route="validate-upload", methods=["POST", "OPTIONS"])
def validate_upload(req: func.HttpRequest) -> func.HttpResponse:
    """
    POST /api/validate-upload
    Expected JSON body:
    {
        "fileName": "Crane Progress 01.jpg",
        "fileSizeBytes": 2457600,
        "projectId": 1,
        "category": "structural",
        "notes": "Level 3 crane lift complete."
    }
    """
    if req.method == "OPTIONS":
        return _json_response({"ok": True}, status_code=200)

    logging.info("SiteSnap validate-upload requested.")

    try:
        body = req.get_json()
    except ValueError:
        return _json_response(
            {"valid": False, "errors": ["Invalid JSON payload."]},
            status_code=400,
        )

    errors = []

    raw_filename = str(body.get("fileName", "")).strip()
    file_size_bytes = body.get("fileSizeBytes")
    project_id = body.get("projectId")
    raw_category = str(body.get("category", "")).strip()
    notes = str(body.get("notes", "")).strip()

    # 1. Validate filename & extension
    if not raw_filename or "." not in raw_filename:
        errors.append("fileName must include a valid file extension (.jpg, .png, or .mp4).")
        ext = ""
        media_type = ""
    else:
        ext = raw_filename.rsplit(".", 1)[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            errors.append(
                f"Unsupported file type '.{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}."
            )
        media_type = "video" if ext == "mp4" else "image"

    # 2. Validate file size limits
    if not isinstance(file_size_bytes, (int, float)) or file_size_bytes <= 0:
        errors.append("fileSizeBytes must be a positive number.")
    elif ext in ALLOWED_EXTENSIONS:
        max_mb = MAX_VIDEO_SIZE_MB if media_type == "video" else MAX_IMAGE_SIZE_MB
        max_bytes = max_mb * 1024 * 1024
        if file_size_bytes > max_bytes:
            size_mb = round(file_size_bytes / (1024 * 1024), 2)
            errors.append(
                f"File size ({size_mb} MB) exceeds the {max_mb} MB limit for {media_type} files."
            )

    # 3. Validate projectId
    if project_id is None or not str(project_id).isdigit() or int(project_id) <= 0:
        errors.append("projectId must be a positive integer.")

    # 4. Validate & normalize category
    canonical_category = _normalize_category(raw_category)
    if not canonical_category:
        errors.append(
            f"Invalid category '{raw_category}'. Allowed: {', '.join(sorted(ALLOWED_CATEGORIES))}."
        )

    # 5. Validate notes length
    if len(notes) > 500:
        errors.append("notes must not exceed 500 characters.")

    if errors:
        return _json_response({"valid": False, "errors": errors}, status_code=400)

    normalized_name = _normalize_filename(raw_filename)
    return _json_response(
        {
            "valid": True,
            "message": "Upload metadata passed validation.",
            "normalized": {
                "fileName": normalized_name,
                "originalFileName": raw_filename,
                "mediaType": media_type,
                "category": canonical_category,
                "projectId": int(project_id),
                "notes": notes,
                "fileSizeBytes": int(file_size_bytes),
            },
        },
        status_code=200,
    )
