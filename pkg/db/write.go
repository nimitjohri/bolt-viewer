package db

import (
	"encoding/json"
	"fmt"
	"strings"

	bolt "go.etcd.io/bbolt"
)

// CreateBucket creates a new root-level bucket.
func (s *Store) CreateBucket(name string) error {
	if s.ReadOnly {
		return fmt.Errorf("database is open in read-only mode")
	}
	return s.DB.Update(func(tx *bolt.Tx) error {
		_, err := tx.CreateBucket([]byte(name))
		return err
	})
}

// CreateNestedBucket creates a nested bucket under the given path.
func (s *Store) CreateNestedBucket(bucketName, parentPath, newBucketName string) error {
	if s.ReadOnly {
		return fmt.Errorf("database is open in read-only mode")
	}
	parts := strings.Split(parentPath, "/")
	return s.DB.Update(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return fmt.Errorf("bucket %q does not exist", bucketName)
		}
		for _, p := range parts {
			if p == "" {
				continue
			}
			b = b.Bucket([]byte(p))
			if b == nil {
				return fmt.Errorf("path %q not found", parentPath)
			}
		}
		_, err := b.CreateBucket([]byte(newBucketName))
		return err
	})
}

// PutKeyValue adds or updates a key-value pair in a bucket.
// If packagePath is non-empty (e.g. "openssl" or "10586/kernel"), creates nested buckets as needed.
// If value is map with only "_raw" key, stores the raw string (for non-JSON values like CPE strings).
func (s *Store) PutKeyValue(bucketName, packagePath, key string, value any) error {
	if s.ReadOnly {
		return fmt.Errorf("database is open in read-only mode")
	}
	var data []byte
	if m, ok := value.(map[string]any); ok && len(m) == 1 && m["_raw"] != nil {
		if raw, ok := m["_raw"].(string); ok {
			data = []byte(raw)
		}
	}
	if data == nil {
		var err error
		data, err = json.Marshal(value)
		if err != nil {
			return fmt.Errorf("marshal value: %w", err)
		}
	}
	return s.DB.Update(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return fmt.Errorf("bucket %q does not exist", bucketName)
		}
		if packagePath != "" {
			parts := strings.Split(packagePath, "/")
			for _, p := range parts {
				next := b.Bucket([]byte(p))
				if next == nil {
					var err error
					next, err = b.CreateBucketIfNotExists([]byte(p))
					if err != nil {
						return err
					}
				}
				b = next
			}
		}
		return b.Put([]byte(key), data)
	})
}

// DeleteKey removes a key-value pair from a bucket.
func (s *Store) DeleteKey(bucketName, packagePath, key string) error {
	if s.ReadOnly {
		return fmt.Errorf("database is open in read-only mode")
	}
	return s.DB.Update(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return fmt.Errorf("bucket %q does not exist", bucketName)
		}
		if packagePath != "" {
			parts := strings.Split(packagePath, "/")
			for _, p := range parts {
				b = b.Bucket([]byte(p))
				if b == nil {
					return fmt.Errorf("path %q not found", packagePath)
				}
			}
		}
		return b.Delete([]byte(key))
	})
}

// DeleteBucket removes a root-level bucket. The bucket must be empty.
func (s *Store) DeleteBucket(name string) error {
	if s.ReadOnly {
		return fmt.Errorf("database is open in read-only mode")
	}
	return s.DB.Update(func(tx *bolt.Tx) error {
		return tx.DeleteBucket([]byte(name))
	})
}

// DeleteNestedBucket removes a nested bucket (e.g. a package under an OS bucket).
func (s *Store) DeleteNestedBucket(bucketName, pathToBucket string) error {
	if s.ReadOnly {
		return fmt.Errorf("database is open in read-only mode")
	}
	parts := strings.Split(pathToBucket, "/")
	if len(parts) < 1 {
		return fmt.Errorf("invalid path")
	}
	return s.DB.Update(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte(bucketName))
		if b == nil {
			return fmt.Errorf("bucket %q does not exist", bucketName)
		}
		for i := 0; i < len(parts)-1; i++ {
			b = b.Bucket([]byte(parts[i]))
			if b == nil {
				return fmt.Errorf("path not found")
			}
		}
		return b.DeleteBucket([]byte(parts[len(parts)-1]))
	})
}

