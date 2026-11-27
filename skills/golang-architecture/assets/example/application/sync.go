package application

import (
	"context"
	"errors"
	"fmt"

	"example.com/architecture-demo/domain"
)

var ErrPersistence = errors.New("persistence failure")

// Repository must atomically insert or replace the profile and increment the
// version only when the configuration revision differs. It may return
// ErrPersistence or context cancellation/deadline errors.
type Repository interface {
	Upsert(ctx context.Context, p domain.Profile, revision string) error
}

type Service struct{ repo Repository }

func NewService(repo Repository) *Service { return &Service{repo: repo} }

func (s *Service) Sync(ctx context.Context, p domain.Profile) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	if err := p.Validate(); err != nil {
		return err
	}
	if err := s.repo.Upsert(ctx, p, p.Revision()); err != nil {
		return fmt.Errorf("sync profile: %w", err)
	}
	return nil
}
