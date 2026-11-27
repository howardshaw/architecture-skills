use crate::domain::Profile;
use std::{error::Error, fmt};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SyncOutcome {
    pub version: u64,
    pub changed: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum StoreError {
    Unavailable,
    VersionExhausted,
}

impl fmt::Display for StoreError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Unavailable => write!(f, "profile storage unavailable"),
            Self::VersionExhausted => write!(f, "profile version exhausted"),
        }
    }
}
impl Error for StoreError {}

pub trait ProfileRepository: Send + Sync {
    /// Atomic insert at version 1; increment only when revision changes.
    /// A revision is an identity, not a monotonic source sequence.
    fn upsert(&self, profile: &Profile) -> Result<SyncOutcome, StoreError>;
}

pub struct SyncAgent<R> {
    repository: R,
}

impl<R: ProfileRepository> SyncAgent<R> {
    pub fn new(repository: R) -> Self {
        Self { repository }
    }

    pub fn execute(&self, profile: &Profile) -> Result<SyncOutcome, StoreError> {
        self.repository.upsert(profile)
    }
}
