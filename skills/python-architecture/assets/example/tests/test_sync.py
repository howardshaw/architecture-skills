import asyncio
import unittest

from application.sync import PersistenceError, SyncError, SyncService
from domain.profile import InvalidProfileError, Profile
from infrastructure.memory import MemoryRepository


class FailingRepository:
    def __init__(self) -> None:
        self.calls = 0

    async def upsert(self, profile: Profile, revision: str) -> None:
        self.calls += 1
        raise PersistenceError("storage unavailable")


class BlockingRepository:
    def __init__(self) -> None:
        self.started = asyncio.Event()
        self.cleaned = asyncio.Event()

    async def upsert(self, profile: Profile, revision: str) -> None:
        self.started.set()
        try:
            await asyncio.Event().wait()
        finally:
            self.cleaned.set()


class SyncTests(unittest.IsolatedAsyncioTestCase):
    async def test_versions_and_status(self) -> None:
        repo = MemoryRepository()
        service = SyncService(repo)
        for config, status, version in [("A", "pending", 1), ("A", "verified", 1), ("B", "verified", 2), ("A", "verified", 3)]:
            with self.subTest(config=config, status=status):
                p = Profile("a", config, status)
                await service.sync(p)
                record = await repo.lookup("a")
                self.assertIsNotNone(record)
                assert record is not None
                self.assertEqual((record.profile, record.revision, record.version), (p, p.revision(), version))

    async def test_failure_and_validation(self) -> None:
        repo = FailingRepository()
        service = SyncService(repo)
        with self.assertRaises(InvalidProfileError):
            await service.sync(Profile("", "A"))
        self.assertEqual(repo.calls, 0)
        with self.assertRaises(SyncError) as raised:
            await service.sync(Profile("a", "A"))
        self.assertIsInstance(raised.exception.__cause__, PersistenceError)
        self.assertEqual(repo.calls, 1)

    async def test_concurrent_revisions(self) -> None:
        repo = MemoryRepository()
        service = SyncService(repo)
        await asyncio.gather(*(service.sync(Profile("a", str(i))) for i in range(20)))
        record = await repo.lookup("a")
        self.assertIsNotNone(record)
        assert record is not None
        self.assertEqual(record.version, 20)

    async def test_cancellation_propagates_and_cleans(self) -> None:
        repo = BlockingRepository()
        task = asyncio.create_task(SyncService(repo).sync(Profile("a", "A")))
        try:
            await asyncio.wait_for(repo.started.wait(), timeout=2)
            task.cancel()
            with self.assertRaises(asyncio.CancelledError):
                await asyncio.wait_for(task, timeout=2)
            self.assertTrue(repo.cleaned.is_set())
        finally:
            if not task.done():
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
