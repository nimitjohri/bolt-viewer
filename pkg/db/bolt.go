package db

import (
	"encoding/json"
	"sort"
	"strings"

	bolt "go.etcd.io/bbolt"
)

// metaBuckets are root-level buckets that are not OS/platform buckets.
// We skip these when iterating for CVE occurrences.
var metaBuckets = map[string]bool{
	"vulnerability":            true,
	"cwes":                     true,
	"eol":                      true,
	"packageToCPE":             true,
	"BaseOSDependencies":       true,
	"ProgLangDependencies":     true,
	"WindowsVersionBuildMap":   true,
	"data-source":              true,
}

// Store wraps a Bolt DB connection.
type Store struct {
	DB       *bolt.DB
	ReadOnly bool
}

// Open opens the Bolt DB at path. readOnly controls whether writes are allowed.
func Open(path string, readOnly bool) (*Store, error) {
	opts := &bolt.Options{ReadOnly: readOnly}
	db, err := bolt.Open(path, 0600, opts)
	if err != nil {
		return nil, err
	}
	return &Store{DB: db, ReadOnly: readOnly}, nil
}

// Close closes the database.
func (s *Store) Close() error {
	return s.DB.Close()
}

// ListBuckets returns all root-level bucket names, sorted.
func (s *Store) ListBuckets() ([]string, error) {
	var names []string
	err := s.DB.View(func(tx *bolt.Tx) error {
		return tx.ForEach(func(name []byte, _ *bolt.Bucket) error {
			names = append(names, string(name))
			return nil
		})
	})
	if err != nil {
		return nil, err
	}
	sort.Strings(names)
	return names, nil
}

// IsOSBucket returns true if the bucket is an OS/platform bucket (not meta).
func IsOSBucket(name string) bool {
	return !metaBuckets[name]
}

// IsFlatBucket returns true if the bucket stores flat key-value pairs (e.g. vulnerability, cwes).
func IsFlatBucket(name string) bool {
	return metaBuckets[name]
}

// ListOSBuckets returns only OS/platform bucket names.
func (s *Store) ListOSBuckets() ([]string, error) {
	all, err := s.ListBuckets()
	if err != nil {
		return nil, err
	}
	var out []string
	for _, n := range all {
		if IsOSBucket(n) {
			out = append(out, n)
		}
	}
	return out, nil
}

// BucketExists returns true if the root bucket exists.
func (s *Store) BucketExists(name string) bool {
	var exists bool
	_ = s.DB.View(func(tx *bolt.Tx) error {
		exists = tx.Bucket([]byte(name)) != nil
		return nil
	})
	return exists
}

// ListPackageNames lists direct child bucket names in an OS bucket.
// For "debian 12" -> package names. For "windows" -> version numbers (10586, etc).
func (s *Store) ListPackageNames(bucketName string, search string) ([]string, error) {
	var names []string
	err := s.DB.View(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return nil
		}
		return b.ForEach(func(k, v []byte) error {
			if v != nil {
				return nil // skip key-value pairs
			}
			name := string(k)
			if search != "" && !strings.Contains(strings.ToLower(name), strings.ToLower(search)) {
				return nil
			}
			names = append(names, name)
			return nil
		})
	})
	if err != nil {
		return nil, err
	}
	sort.Strings(names)
	return names, nil
}

// ListKeys lists key names in a flat bucket (e.g. vulnerability, cwes).
// Supports search filter and pagination.
func (s *Store) ListKeys(bucketName string, search string, page, limit int) ([]string, int, error) {
	if limit <= 0 {
		limit = 50
	}
	if page < 1 {
		page = 1
	}
	var all []string
	err := s.DB.View(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return nil
		}
		return b.ForEach(func(k, v []byte) error {
			if v == nil {
				return nil // skip sub-buckets
			}
			name := string(k)
			if search != "" && !strings.Contains(strings.ToLower(name), strings.ToLower(search)) {
				return nil
			}
			all = append(all, name)
			return nil
		})
	})
	if err != nil {
		return nil, 0, err
	}
	sort.Strings(all)
	total := len(all)
	offset := (page - 1) * limit
	if offset >= total {
		return []string{}, total, nil
	}
	end := offset + limit
	if end > total {
		end = total
	}
	return all[offset:end], total, nil
}

// GetKeyValue returns the value for a key at the root of a bucket.
func (s *Store) GetKeyValue(bucketName, key string) ([]byte, error) {
	return s.GetValueAtPath(bucketName, "", key)
}

// GetValueAtPath navigates to bucket/path and returns the value for key.
// path can be empty (root) or "pkg1/pkg2" for nested.
func (s *Store) GetValueAtPath(bucketName, path, key string) ([]byte, error) {
	var data []byte
	err := s.DB.View(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return nil
		}
		for _, p := range strings.Split(path, "/") {
			if p == "" {
				continue
			}
			b = b.Bucket([]byte(p))
			if b == nil {
				return nil
			}
		}
		data = b.Get([]byte(key))
		return nil
	})
	return data, err
}

// ContentsResult holds the result of ListContents.
type ContentsResult struct {
	SubBuckets   []string       `json:"subBuckets"`
	Entries      []PackageEntry `json:"entries"`
	TotalEntries int            `json:"totalEntries"`
	Page         int            `json:"page"`
	Limit        int            `json:"limit"`
}

// ListContents returns sub-buckets and key-value entries at bucket/path.
// path can be empty (root) or "pkg1/pkg2" for nested.
// Entries are paginated when count > limit.
func (s *Store) ListContents(bucketName, path, search string, page, limit int) (*ContentsResult, error) {
	if limit <= 0 {
		limit = 50
	}
	if page < 1 {
		page = 1
	}
	result := &ContentsResult{Page: page, Limit: limit}
	err := s.DB.View(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return nil
		}
		for _, p := range strings.Split(path, "/") {
			if p == "" {
				continue
			}
			b = b.Bucket([]byte(p))
			if b == nil {
				return nil
			}
		}
		var subBuckets []string
		var allEntries []PackageEntry
		forEachErr := b.ForEach(func(k, v []byte) error {
			if v == nil {
				name := string(k)
				if search != "" && !strings.Contains(strings.ToLower(name), strings.ToLower(search)) {
					return nil
				}
				subBuckets = append(subBuckets, name)
				return nil
			}
			keyStr := string(k)
			if search != "" && !strings.Contains(strings.ToLower(keyStr), strings.ToLower(search)) {
				return nil
			}
			var val map[string]any
			if err := json.Unmarshal(v, &val); err != nil || val == nil {
				// Non-JSON value (e.g. plain string, CPE) - preserve as _raw
				val = map[string]any{"_raw": string(v)}
			}
			allEntries = append(allEntries, PackageEntry{Key: keyStr, Value: val})
			return nil
		})
		if forEachErr != nil {
			return forEachErr
		}
		sort.Strings(subBuckets)
		sort.Slice(allEntries, func(i, j int) bool { return allEntries[i].Key < allEntries[j].Key })
		result.SubBuckets = subBuckets
		result.TotalEntries = len(allEntries)
		offset := (page - 1) * limit
		if offset >= len(allEntries) {
			result.Entries = []PackageEntry{}
			return nil
		}
		end := offset + limit
		if end > len(allEntries) {
			end = len(allEntries)
		}
		result.Entries = allEntries[offset:end]
		return nil
	})
	return result, err
}
