package application_test

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"

	"example.com/architecture-demo/application"
	"example.com/architecture-demo/domain"
	"example.com/architecture-demo/infrastructure/memory"
)

func TestSyncVersions(t *testing.T) {
	store := memory.New()
	svc := application.NewService(store)
	for _, tc := range []struct {
		config, status string
		version        int
	}{
		{"A", "pending", 1}, {"A", "verified", 1}, {"B", "verified", 2}, {"A", "verified", 3},
	} {
		p := domain.Profile{ID: "a", Config: tc.config, VerificationStatus: tc.status}
		if err := svc.Sync(context.Background(), p); err != nil {
			t.Fatal(err)
		}
		got, ok := store.Lookup("a")
		if !ok || got.Version != tc.version || got.Profile != p || got.Revision != p.Revision() {
			t.Fatalf("unexpected record: %+v", got)
		}
	}
}

type failingRepo struct{ calls int }

func (r *failingRepo) Upsert(context.Context, domain.Profile, string) error {
	r.calls++
	return application.ErrPersistence
}

func TestFailureAndValidation(t *testing.T) {
	r := &failingRepo{}
	svc := application.NewService(r)
	if err := svc.Sync(context.Background(), domain.Profile{}); !errors.Is(err, domain.ErrInvalidProfile) || r.calls != 0 {
		t.Fatalf("invalid profile: %v", err)
	}
	p := domain.Profile{ID: "a", Config: "A"}
	if err := svc.Sync(context.Background(), p); !errors.Is(err, application.ErrPersistence) || r.calls != 1 {
		t.Fatalf("persistence: %v", err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := svc.Sync(ctx, p); !errors.Is(err, context.Canceled) || r.calls != 1 {
		t.Fatalf("cancellation: %v", err)
	}
}

func TestConcurrentDistinctRevisions(t *testing.T) {
	store := memory.New()
	svc := application.NewService(store)
	const n = 20
	var wg sync.WaitGroup
	errs := make(chan error, n)
	start := make(chan struct{})
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			<-start
			errs <- svc.Sync(context.Background(), domain.Profile{ID: "a", Config: fmt.Sprint(i)})
		}(i)
	}
	close(start)
	wg.Wait()
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatal(err)
		}
	}
	got, ok := store.Lookup("a")
	if !ok || got.Version != n {
		t.Fatalf("lost update: %+v", got)
	}
}
