from typing import Protocol

from domain.profile import Profile


class PersistenceError(Exception):
    """Stable adapter failure."""


class SyncError(Exception):
    """Application use-case failure."""


class Repository(Protocol):
    async def upsert(self, profile: Profile, revision: str) -> None:
        """Atomically insert or replace; increment only on revision change."""
        ...


class SyncService:
    def __init__(self, repository: Repository) -> None:
        self._repository = repository

    async def sync(self, profile: Profile) -> None:
        profile.validate()
        try:
            await self._repository.upsert(profile, profile.revision())
        except PersistenceError as exc:
            raise SyncError("Failed to sync profile") from exc
