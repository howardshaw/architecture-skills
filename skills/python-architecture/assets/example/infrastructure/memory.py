import asyncio
from dataclasses import dataclass

from domain.profile import Profile


@dataclass(frozen=True)
class Record:
    profile: Profile
    revision: str
    version: int


class MemoryRepository:
    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._records: dict[str, Record] = {}

    async def upsert(self, profile: Profile, revision: str) -> None:
        async with self._lock:
            old = self._records.get(profile.id)
            version = 1 if old is None else old.version + int(old.revision != revision)
            self._records[profile.id] = Record(profile, revision, version)

    async def lookup(self, profile_id: str) -> Record | None:
        async with self._lock:
            return self._records.get(profile_id)
