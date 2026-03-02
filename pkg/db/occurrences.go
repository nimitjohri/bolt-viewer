package db

import (
	"encoding/json"
	"strings"

	bolt "go.etcd.io/bbolt"
)

// Occurrence represents a CVE occurrence in an OS bucket (platform + package + advisory).
type Occurrence struct {
	Platform string         `json:"platform"`
	Package  string         `json:"package"`
	Advisory map[string]any `json:"advisory"`
}

// GetOccurrences finds all platform→package pairs where the CVE exists.
// Iterates all OS buckets, including nested structure for Windows (windows/version/package).
func (s *Store) GetOccurrences(cveID string, platformFilter []string) ([]Occurrence, error) {
	cveBytes := []byte(cveID)
	filterSet := make(map[string]bool)
	for _, p := range platformFilter {
		filterSet[p] = true
	}

	var result []Occurrence
	err := s.DB.View(func(tx *bolt.Tx) error {
		return tx.ForEach(func(name []byte, _ *bolt.Bucket) error {
			bucketName := string(name)
			if !IsOSBucket(bucketName) {
				return nil
			}
			if len(filterSet) > 0 && !filterSet[bucketName] {
				return nil
			}
			b := tx.Bucket(name)
			if b == nil {
				return nil
			}
			collectFromBucket(b, bucketName, "", cveBytes, &result, filterSet)
			return nil
		})
	})
	if err != nil {
		return nil, err
	}
	return result, nil
}

// collectFromBucket walks a bucket.
// - For standard OS (debian 12): platformPath="debian 12", subPath="", children are package buckets. Recurse with (platformPath, packageName).
// - For Windows: platformPath="windows", subPath="10586", children are package buckets. Recurse with (platformPath+"/"+subPath, packageName).
// - When we see a CVE key-value, we're in a package bucket: add Occurrence{Platform: platformPath, Package: subPath}.
func collectFromBucket(b *bolt.Bucket, platformPath, subPath string, cveBytes []byte, result *[]Occurrence, filterSet map[string]bool) {
	b.ForEach(func(k, v []byte) error {
		if v != nil {
			// key-value pair (CVE -> advisory)
			if string(k) == string(cveBytes) {
				var adv map[string]any
				_ = json.Unmarshal(v, &adv)
				if adv == nil {
					adv = make(map[string]any)
				}
				*result = append(*result, Occurrence{
					Platform: platformPath,
					Package:  subPath,
					Advisory: adv,
				})
			}
			return nil
		}
		// nested bucket
		sub := b.Bucket(k)
		if sub == nil {
			return nil
		}
		key := string(k)
		var nextPlatform, nextSub string
		if subPath == "" {
			// First level: k is package (debian) or version (windows)
			nextPlatform = platformPath
			nextSub = key
		} else {
			// Second level (windows): subPath is version, k is package
			nextPlatform = platformPath + "/" + subPath
			nextSub = key
		}
		if len(filterSet) > 0 && !matchesFilter(nextPlatform, filterSet) {
			return nil
		}
		collectFromBucket(sub, nextPlatform, nextSub, cveBytes, result, filterSet)
		return nil
	})
}

func matchesFilter(platform string, filterSet map[string]bool) bool {
	for f := range filterSet {
		if strings.HasPrefix(platform, f) || strings.HasPrefix(f, platform) {
			return true
		}
	}
	return false
}
