package api

import (
	"net/http"
	"strings"
)

// Routes returns the HTTP handler with all routes.
func Routes(h *Handlers) http.Handler {
	mux := http.NewServeMux()

	// API routes
	mux.HandleFunc("/api/mode", cors(h.GetMode))
	mux.HandleFunc("/api/search/vulnerabilities", cors(h.SearchVulnerabilities))
	mux.HandleFunc("/api/vulnerabilities/", cors(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/occurrences") {
			h.GetOccurrences(w, r)
			return
		}
		h.GetVulnerability(w, r)
	}))
	bucketsHandler := cors(func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/api/buckets")
		path = strings.TrimPrefix(path, "/")
		if path == "" {
			if r.Method == http.MethodPost {
				h.CreateBucket(w, r)
				return
			}
			h.ListBuckets(w, r)
			return
		}
		if r.Method == http.MethodPost && strings.HasSuffix(path, "/keys") {
			h.PutKeyValue(w, r)
			return
		}
		if r.Method == http.MethodDelete {
			if strings.Contains(path, "/keys/") {
				h.DeleteKey(w, r)
				return
			}
			if strings.Contains(path, "/buckets") {
				h.DeleteBucketHandler(w, r)
				return
			}
			h.DeleteBucketHandler(w, r)
			return
		}
		if r.Method == http.MethodGet {
			if strings.Contains(path, "/packages/") && strings.Contains(path, "/vulns/") {
				h.GetAdvisory(w, r)
				return
			}
			if strings.Contains(path, "/packages/") {
				h.GetPackageEntries(w, r)
				return
			}
			if strings.Contains(path, "/keys/") {
				h.GetKeyValue(w, r)
				return
			}
			if strings.HasSuffix(path, "/contents") || !strings.Contains(path, "/") {
				h.ListContents(w, r)
				return
			}
			http.NotFound(w, r)
			return
		}
		http.NotFound(w, r)
	})
	mux.HandleFunc("/api/buckets", bucketsHandler)
	mux.HandleFunc("/api/buckets/", bucketsHandler)

	return mux
}
