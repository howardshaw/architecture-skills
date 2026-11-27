use std::{error::Error, fmt};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Profile {
    id: String,
    revision: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProfileError {
    InvalidId,
    InvalidRevision,
}

impl fmt::Display for ProfileError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidId => write!(f, "invalid profile ID"),
            Self::InvalidRevision => write!(f, "invalid revision"),
        }
    }
}
impl Error for ProfileError {}

impl Profile {
    pub fn new(id: String, revision: String) -> Result<Self, ProfileError> {
        if id.trim().is_empty() {
            return Err(ProfileError::InvalidId);
        }
        if revision.trim().is_empty() {
            return Err(ProfileError::InvalidRevision);
        }
        Ok(Self { id, revision })
    }

    pub fn id(&self) -> &str {
        &self.id
    }

    pub fn revision(&self) -> &str {
        &self.revision
    }
}
