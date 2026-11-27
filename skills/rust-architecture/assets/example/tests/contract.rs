use profile_sync_example::{
    application::{ProfileRepository, StoreError, SyncAgent},
    domain::{Profile, ProfileError},
    infrastructure::MemoryRepository,
};
use std::sync::{Arc, Barrier};

fn profile(revision: &str) -> Profile {
    Profile::new("agent-1".into(), revision.into()).expect("valid fixture")
}

#[test]
fn rejects_invalid_input() {
    assert_eq!(
        Profile::new(" ".into(), "r1".into()),
        Err(ProfileError::InvalidId)
    );
    assert_eq!(
        Profile::new("agent-1".into(), " ".into()),
        Err(ProfileError::InvalidRevision)
    );
}

#[test]
fn version_contract() {
    let service = SyncAgent::new(MemoryRepository::default());
    let first = service.execute(&profile("r1")).unwrap();
    assert_eq!(first.version, 1);
    assert!(first.changed);
    let same = service.execute(&profile("r1")).unwrap();
    assert_eq!(same.version, 1);
    assert!(!same.changed);
    let next = service.execute(&profile("r2")).unwrap();
    assert_eq!(next.version, 2);
    assert!(next.changed);
    let replay = service.execute(&profile("r1")).unwrap();
    assert_eq!(replay.version, 3);
    assert!(replay.changed);
}

#[test]
fn concurrent_distinct_revisions_have_distinct_versions() {
    let service = Arc::new(SyncAgent::new(MemoryRepository::default()));
    let barrier = Arc::new(Barrier::new(9));
    let mut handles = Vec::new();
    for index in 0..8 {
        let service = Arc::clone(&service);
        let barrier = Arc::clone(&barrier);
        handles.push(std::thread::spawn(move || {
            let input = profile(&format!("r{index}"));
            barrier.wait();
            service.execute(&input).unwrap().version
        }));
    }
    barrier.wait();
    let mut versions: Vec<_> = handles
        .into_iter()
        .map(|task| task.join().unwrap())
        .collect();
    versions.sort_unstable();
    assert_eq!(versions, (1..=8).collect::<Vec<_>>());
}

struct FailingRepository;
impl ProfileRepository for FailingRepository {
    fn upsert(
        &self,
        _profile: &Profile,
    ) -> Result<profile_sync_example::application::SyncOutcome, StoreError> {
        Err(StoreError::Unavailable)
    }
}

#[test]
fn propagates_stable_storage_error() {
    let service = SyncAgent::new(FailingRepository);
    assert_eq!(
        service.execute(&profile("r1")),
        Err(StoreError::Unavailable)
    );
}
