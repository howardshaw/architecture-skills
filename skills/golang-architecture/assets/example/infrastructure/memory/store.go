package memory

import (
	"context"
	"sync"

	"example.com/architecture-demo/application"
	"example.com/architecture-demo/domain"
)

type Record struct {
	Profile  domain.Profile
	Revision string
	Version  int
}

type Store struct {
	mu      sync.Mutex
	records map[string]Record
}

func New() *Store { return &Store{records: make(map[string]Record)} }

var _ application.Repository = (*Store)(nil)

func (s *Store) Upsert(ctx context.Context, p domain.Profile, revision string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return err
	}
	record, found := s.records[p.ID]
	if !found || record.Revision != revision {
		record.Version++
	}
	record.Profile, record.Revision = p, revision
	s.records[p.ID] = record
	return nil
}

// Lookup is a test/demo inspection helper, not part of the write port.
func (s *Store) Lookup(id string) (Record, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	record, ok := s.records[id]
	return record, ok
}
