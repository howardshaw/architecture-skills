from dataclasses import dataclass
from hashlib import sha256


class InvalidProfileError(ValueError):
    pass


@dataclass(frozen=True)
class Profile:
    id: str
    config: str
    verification_status: str = "pending"

    def validate(self) -> None:
        if not self.id.strip() or not self.config.strip():
            raise InvalidProfileError("id and config are required")

    def revision(self) -> str:
        return sha256(self.config.encode("utf-8")).hexdigest()
