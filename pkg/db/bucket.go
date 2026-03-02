package db

import (
	"encoding/json"
	"strings"

	bolt "go.etcd.io/bbolt"
)

// PackageEntry represents a CVE key and its advisory value in a package bucket.
type PackageEntry struct {
	Key   string         `json:"key"`
	Value map[string]any `json:"value"`
}

// GetPackageEntries returns all CVE→advisory entries for a package in an OS bucket.
// For standard OS: bucketName="debian 12", packagePath="openssl".
// For Windows: bucketName="windows", packagePath="10586/kernel".
func (s *Store) GetPackageEntries(bucketName, packagePath string) ([]PackageEntry, error) {
	parts := strings.Split(packagePath, "/")
	var entries []PackageEntry
	err := s.DB.View(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return nil
		}
		for _, p := range parts {
			b = b.Bucket([]byte(p))
			if b == nil {
				return nil
			}
		}
		return b.ForEach(func(k, v []byte) error {
			if v == nil {
				return nil
			}
			var val map[string]any
			if err := json.Unmarshal(v, &val); err != nil || val == nil {
				val = map[string]any{"_raw": string(v)}
			}
			entries = append(entries, PackageEntry{Key: string(k), Value: val})
			return nil
		})
	})
	return entries, err
}

// GetAdvisory returns a single advisory for CVE in a package.
func (s *Store) GetAdvisory(bucketName, packagePath, cveID string) (map[string]any, error) {
	parts := strings.Split(packagePath, "/")
	var data []byte
	err := s.DB.View(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return nil
		}
		for _, p := range parts {
			b = b.Bucket([]byte(p))
			if b == nil {
				return nil
			}
		}
		data = b.Get([]byte(cveID))
		return nil
	})
	if err != nil || data == nil {
		return nil, err
	}
	var v map[string]any
	if err := json.Unmarshal(data, &v); err != nil {
		return nil, err
	}
	return v, nil
}
