package api

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"bolt-viewer/pkg/db"
)

// Handlers holds the DB store and write mode flag.
type Handlers struct {
	Store    *db.Store
	WriteMode bool
}

// cors adds CORS headers.
func cors(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}
		next(w, r)
	}
}

// jsonResponse writes JSON response.
func jsonResponse(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// jsonError writes error JSON.
func jsonError(w http.ResponseWriter, status int, msg string) {
	jsonResponse(w, status, map[string]string{"error": msg})
}

// GetMode returns read or write.
func (h *Handlers) GetMode(w http.ResponseWriter, r *http.Request) {
	mode := "read"
	if h.WriteMode {
		mode = "write"
	}
	jsonResponse(w, http.StatusOK, map[string]string{"mode": mode})
}

// SearchVulnerabilities handles GET /api/search/vulnerabilities.
func (h *Handlers) SearchVulnerabilities(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	mode := db.SearchMode(r.URL.Query().Get("mode"))
	if mode == "" {
		mode = db.ModeExact
	}
	caseMode := r.URL.Query().Get("case")
	if caseMode == "" {
		caseMode = db.CaseInsensitive
	}
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit < 1 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}

	ids, total, err := h.Store.SearchVulnerabilities(q, mode, caseMode, page, limit)
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	jsonResponse(w, http.StatusOK, map[string]any{
		"ids":   ids,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

// GetVulnerability handles GET /api/vulnerabilities/:cveId.
func (h *Handlers) GetVulnerability(w http.ResponseWriter, r *http.Request) {
	cveID := strings.TrimPrefix(r.URL.Path, "/api/vulnerabilities/")
	cveID = strings.TrimSuffix(cveID, "/")
	if cveID == "" {
		jsonError(w, http.StatusBadRequest, "missing CVE ID")
		return
	}
	v, err := h.Store.GetVulnerability(cveID)
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if v == nil {
		jsonError(w, http.StatusNotFound, "vulnerability not found")
		return
	}
	jsonResponse(w, http.StatusOK, v)
}

// GetOccurrences handles GET /api/vulnerabilities/:cveId/occurrences.
func (h *Handlers) GetOccurrences(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/api/vulnerabilities/")
	path = strings.TrimSuffix(path, "/occurrences")
	path = strings.TrimSuffix(path, "/")
	cveID := path
	if cveID == "" {
		jsonError(w, http.StatusBadRequest, "missing CVE ID")
		return
	}
	platforms := r.URL.Query()["os"]
	occ, err := h.Store.GetOccurrences(cveID, platforms)
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	jsonResponse(w, http.StatusOK, map[string]any{"occurrences": occ})
}

// ListBuckets handles GET /api/buckets.
func (h *Handlers) ListBuckets(w http.ResponseWriter, r *http.Request) {
	names, err := h.Store.ListBuckets()
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	jsonResponse(w, http.StatusOK, map[string]any{"buckets": names})
}

// ListContents handles GET /api/buckets/:bucketName/contents.
// Returns sub-buckets and key-value entries at bucket/path for any bucket structure.
func (h *Handlers) ListContents(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/api/buckets/")
	path = strings.TrimSuffix(path, "/contents")
	path = strings.TrimSuffix(path, "/")
	bucketName := path
	if bucketName == "" {
		jsonError(w, http.StatusBadRequest, "missing bucket name")
		return
	}
	pathParam := r.URL.Query().Get("path")
	search := r.URL.Query().Get("search")
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit < 1 {
		limit = 50
	}
	if limit > 200 {
		limit = 200
	}
	result, err := h.Store.ListContents(bucketName, pathParam, search, page, limit)
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	jsonResponse(w, http.StatusOK, map[string]any{
		"subBuckets":   result.SubBuckets,
		"entries":      result.Entries,
		"totalEntries": result.TotalEntries,
		"page":         result.Page,
		"limit":        result.Limit,
	})
}

// GetKeyValue handles GET /api/buckets/:bucketName/keys/:key.
// Supports optional path query param for nested paths (e.g. eol/debian 12).
func (h *Handlers) GetKeyValue(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/api/buckets/")
	parts := strings.Split(path, "/keys/")
	if len(parts) != 2 {
		jsonError(w, http.StatusBadRequest, "invalid path")
		return
	}
	bucketName := strings.TrimSuffix(parts[0], "/")
	key := strings.TrimPrefix(parts[1], "/")
	if bucketName == "" || key == "" {
		jsonError(w, http.StatusBadRequest, "missing bucket or key")
		return
	}
	pathParam := r.URL.Query().Get("path")
	data, err := h.Store.GetValueAtPath(bucketName, pathParam, key)
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if data == nil {
		jsonError(w, http.StatusNotFound, "key not found")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}

// GetPackageEntries handles GET /api/buckets/:bucketName/packages/:pkgPath.
func (h *Handlers) GetPackageEntries(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/api/buckets/")
	parts := strings.SplitN(path, "/packages/", 2)
	if len(parts) != 2 {
		jsonError(w, http.StatusBadRequest, "invalid path")
		return
	}
	bucketName := parts[0]
	pkgPath := strings.Split(parts[1], "/vulns/")[0]
	pkgPath = strings.TrimSuffix(pkgPath, "/")
	if bucketName == "" || pkgPath == "" {
		jsonError(w, http.StatusBadRequest, "missing bucket or package")
		return
	}
	entries, err := h.Store.GetPackageEntries(bucketName, pkgPath)
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	jsonResponse(w, http.StatusOK, map[string]any{"entries": entries})
}

// GetAdvisory handles GET /api/buckets/:bucketName/packages/:pkgPath/vulns/:cveId.
func (h *Handlers) GetAdvisory(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/api/buckets/")
	parts := strings.Split(path, "/vulns/")
	if len(parts) != 2 {
		jsonError(w, http.StatusBadRequest, "invalid path")
		return
	}
	rest := strings.TrimSuffix(parts[0], "/")
	idx := strings.Index(rest, "/packages/")
	if idx < 0 {
		jsonError(w, http.StatusBadRequest, "invalid path")
		return
	}
	bucketName := rest[:idx]
	pkgPath := rest[idx+len("/packages/"):]
	cveID := parts[1]
	if bucketName == "" || pkgPath == "" || cveID == "" {
		jsonError(w, http.StatusBadRequest, "missing bucket, package, or CVE ID")
		return
	}
	adv, err := h.Store.GetAdvisory(bucketName, pkgPath, cveID)
	if err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if adv == nil {
		jsonError(w, http.StatusNotFound, "advisory not found")
		return
	}
	jsonResponse(w, http.StatusOK, adv)
}

// CreateBucket handles POST /api/buckets (write mode).
func (h *Handlers) CreateBucket(w http.ResponseWriter, r *http.Request) {
	if !h.WriteMode {
		jsonError(w, http.StatusForbidden, "write mode required")
		return
	}
	var body struct {
		Name       string `json:"name"`
		ParentPath string `json:"parentPath"`
		BucketName string `json:"bucketName"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		jsonError(w, http.StatusBadRequest, "invalid JSON: "+err.Error())
		return
	}
	if body.Name == "" {
		jsonError(w, http.StatusBadRequest, "name is required")
		return
	}
	if body.BucketName != "" {
		if err := h.Store.CreateNestedBucket(body.BucketName, body.ParentPath, body.Name); err != nil {
			jsonError(w, http.StatusInternalServerError, err.Error())
			return
		}
	} else if err := h.Store.CreateBucket(body.Name); err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	jsonResponse(w, http.StatusCreated, map[string]string{"name": body.Name})
}

// PutKeyValue handles POST /api/buckets/:bucketName/keys (write mode).
func (h *Handlers) PutKeyValue(w http.ResponseWriter, r *http.Request) {
	if !h.WriteMode {
		jsonError(w, http.StatusForbidden, "write mode required")
		return
	}
	path := strings.TrimPrefix(r.URL.Path, "/api/buckets/")
	path = strings.TrimSuffix(path, "/keys")
	path = strings.TrimSuffix(path, "/")
	parts := strings.SplitN(path, "/", 2)
	bucketName := parts[0]
	if bucketName == "" {
		jsonError(w, http.StatusBadRequest, "missing bucket name")
		return
	}
	var body struct {
		Key         string `json:"key"`
		Value       any    `json:"value"`
		PackagePath string `json:"packagePath"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		jsonError(w, http.StatusBadRequest, "invalid JSON: "+err.Error())
		return
	}
	if body.Key == "" {
		jsonError(w, http.StatusBadRequest, "key is required")
		return
	}
	if err := h.Store.PutKeyValue(bucketName, body.PackagePath, body.Key, body.Value); err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	jsonResponse(w, http.StatusOK, map[string]string{"status": "ok"})
}

// DeleteKey handles DELETE /api/buckets/:bucketName/keys/:key (write mode).
func (h *Handlers) DeleteKey(w http.ResponseWriter, r *http.Request) {
	if !h.WriteMode {
		jsonError(w, http.StatusForbidden, "write mode required")
		return
	}
	path := strings.TrimPrefix(r.URL.Path, "/api/buckets/")
	path = strings.TrimSuffix(path, "/")
	// path is like "bucketName/keys/keyName"
	parts := strings.Split(path, "/keys/")
	if len(parts) != 2 {
		jsonError(w, http.StatusBadRequest, "invalid path")
		return
	}
	bucketName := parts[0]
	key := parts[1]
	packagePath := r.URL.Query().Get("packagePath")
	if err := h.Store.DeleteKey(bucketName, packagePath, key); err != nil {
		jsonError(w, http.StatusInternalServerError, err.Error())
		return
	}
	jsonResponse(w, http.StatusOK, map[string]string{"status": "ok"})
}

// DeleteBucketHandler handles DELETE /api/buckets/:name or DELETE /api/buckets/:name/buckets?path= (write mode).
func (h *Handlers) DeleteBucketHandler(w http.ResponseWriter, r *http.Request) {
	if !h.WriteMode {
		jsonError(w, http.StatusForbidden, "write mode required")
		return
	}
	path := strings.TrimPrefix(r.URL.Path, "/api/buckets/")
	path = strings.TrimSuffix(path, "/")
	pathParam := r.URL.Query().Get("path")
	if pathParam != "" {
		// Delete nested bucket: path is "bucketName" or "bucketName/buckets"
		bucketName := strings.TrimSuffix(path, "/buckets")
		if err := h.Store.DeleteNestedBucket(bucketName, pathParam); err != nil {
			jsonError(w, http.StatusInternalServerError, err.Error())
			return
		}
	} else {
		if err := h.Store.DeleteBucket(path); err != nil {
			jsonError(w, http.StatusInternalServerError, err.Error())
			return
		}
	}
	jsonResponse(w, http.StatusOK, map[string]string{"status": "ok"})
}
