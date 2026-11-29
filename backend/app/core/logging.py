import logging
import re
from typing import Iterable


SECRET_PATTERNS = [
    re.compile(r"(AIza[0-9A-Za-z\-_]{20,})"),
    re.compile(r"(sk-[0-9A-Za-z\-_]{16,})"),
    re.compile(r"(gh[pousr]_[0-9A-Za-z]{20,})"),
    re.compile(r"(Bearer\s+[0-9A-Za-z\-._~+/]+=*)", re.IGNORECASE),
    re.compile(r"(postgres(?:ql)?(?:\+psycopg)?://[^:]+:)([^@]+)(@)", re.IGNORECASE),
]


class SecretRedactionFilter(logging.Filter):
    """Redacts known secret patterns and configured runtime secrets from logs."""

    def __init__(self, secrets_to_redact: Iterable[str] = ()) -> None:
        super().__init__()
        self._secrets = [s for s in secrets_to_redact if s and len(s) >= 6]

    def redact(self, text: str) -> str:
        redacted = text
        for secret in self._secrets:
            if secret in redacted:
                redacted = redacted.replace(secret, "[REDACTED]")
        for idx, pattern in enumerate(SECRET_PATTERNS):
            if idx == 4:
                redacted = pattern.sub(r"\1[REDACTED]\3", redacted)
            else:
                redacted = pattern.sub("[REDACTED]", redacted)
        return redacted

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = self.redact(record.msg)
        if record.args:
            if isinstance(record.args, tuple):
                record.args = tuple(
                    self.redact(a) if isinstance(a, str) else a for a in record.args
                )
            elif isinstance(record.args, dict):
                record.args = {
                    k: self.redact(v) if isinstance(v, str) else v
                    for k, v in record.args.items()
                }
        return True


def configure_logging(level: str = "INFO", secrets_to_redact: Iterable[str] = ()) -> None:
    root = logging.getLogger()
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    redactor = SecretRedactionFilter(secrets_to_redact)
    if not root.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            "%(asctime)s | %(levelname)s | %(name)s | %(message)s"
        )
        handler.setFormatter(formatter)
        root.addHandler(handler)
    for handler in root.handlers:
        handler.addFilter(redactor)
