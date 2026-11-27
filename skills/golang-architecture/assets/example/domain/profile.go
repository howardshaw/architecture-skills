package domain

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
)

var ErrInvalidProfile = errors.New("invalid profile")

type Profile struct {
	ID                 string
	Config             string
	VerificationStatus string
}

func (p Profile) Validate() error {
	if strings.TrimSpace(p.ID) == "" || strings.TrimSpace(p.Config) == "" {
		return ErrInvalidProfile
	}
	return nil
}

// Revision hashes only the configuration, not mutable verification status.
func (p Profile) Revision() string {
	digest := sha256.Sum256([]byte(p.Config))
	return hex.EncodeToString(digest[:])
}
