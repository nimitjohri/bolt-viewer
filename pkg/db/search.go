package db

import (
	"regexp"
	"strings"
	"unicode"

	bolt "go.etcd.io/bbolt"
)

// SearchMode is the type of CVE ID matching.
type SearchMode string

const (
	ModeRegex  SearchMode = "regex"
	ModeExact  SearchMode = "exact"
	ModeWord   SearchMode = "word"
	CaseSensitive   = "sensitive"
	CaseInsensitive = "insensitive"
)

// SearchVulnerabilities searches CVE IDs in the vulnerability bucket.
// mode: regex, exact, word. caseMode: sensitive, insensitive.
func (s *Store) SearchVulnerabilities(query string, mode SearchMode, caseMode string, page, limit int) ([]string, int, error) {
	if limit <= 0 {
		limit = 20
	}
	if page < 1 {
		page = 1
	}

	var matches []string
	err := s.DB.View(func(tx *bolt.Tx) error {
		b := tx.Bucket([]byte("vulnerability"))
		if b == nil {
			return nil
		}
		c := b.Cursor()
		for k, _ := c.First(); k != nil; k, _ = c.Next() {
			key := string(k)
			if matchKey(key, query, mode, caseMode) {
				matches = append(matches, key)
			}
		}
		return nil
	})
	if err != nil {
		return nil, 0, err
	}

	total := len(matches)
	offset := (page - 1) * limit
	if offset >= total {
		return []string{}, total, nil
	}
	end := offset + limit
	if end > total {
		end = total
	}
	return matches[offset:end], total, nil
}

func matchKey(key, query string, mode SearchMode, caseMode string) bool {
	if query == "" {
		return true
	}
	keyCheck := key
	queryCheck := query
	if caseMode == CaseInsensitive {
		keyCheck = strings.ToLower(key)
		queryCheck = strings.ToLower(query)
	}

	switch mode {
	case ModeExact:
		return keyCheck == queryCheck
	case ModeRegex:
		re, err := regexp.Compile(queryCheck)
		if err != nil {
			return false
		}
		return re.MatchString(keyCheck)
	case ModeWord:
		return wordMatch(keyCheck, queryCheck)
	default:
		return strings.Contains(keyCheck, queryCheck)
	}
}

func wordMatch(text, word string) bool {
	if word == "" {
		return true
	}
	idx := strings.Index(text, word)
	if idx < 0 {
		return false
	}
	before := idx == 0 || !unicode.IsLetter(rune(text[idx-1])) && !unicode.IsDigit(rune(text[idx-1]))
	after := idx+len(word) >= len(text) || !unicode.IsLetter(rune(text[idx+len(word)])) && !unicode.IsDigit(rune(text[idx+len(word)]))
	return before && after
}
