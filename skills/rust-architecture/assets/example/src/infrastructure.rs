use crate::{
    application::{ProfileRepository, StoreError, SyncOutcome},
    domain::Profile,
};
use std::{collections::HashMap, sync::Mutex};

#[derive(Default)]
pub struct MemoryRepository {
    rows: Mutex<HashMap<String, (String, u64)>>,
}

impl ProfileRepository for MemoryRepository {
    fn upsert(&self, profile: &Profile) -> Result<SyncOutcome, StoreError> {
        let mut rows = self.rows.lock().map_err(|_| StoreError::Unavailable)?;
        match rows.get_mut(profile.id()) {
            Some((revision, version)) => {
                if revision.as_str() == profile.revision() {
                    return Ok(SyncOutcome {
                        version: *version,
                        changed: false,
                    });
                }
                let next = version.checked_add(1).ok_or(StoreError::VersionExhausted)?;
                *revision = profile.revision().to_owned();
                *version = next;
                Ok(SyncOutcome {
                    version: next,
                    changed: true,
                })
            }
            None => {
                let id = profile.id().to_owned();
                let revision = profile.revision().to_owned();
                rows.insert(id, (revision, 1));
                Ok(SyncOutcome {
                    version: 1,
                    changed: true,
                })
            }
        }
    }
}
