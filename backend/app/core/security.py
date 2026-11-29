import re
import time
from collections import defaultdict, deque
from typing import Optional
from fastapi import Header, HTTPException, Request, status

from app.core.config import get_settings


class InMemoryRateLimiter:
    """Sliding-window per-IP rate limiter."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit_per_minute: int) -> None:
        now = time.monotonic()
        window_start = now - 60.0
        bucket = self._hits[key]
        while bucket and bucket[0] < window_start:
            bucket.popleft()
        if len(bucket) >= limit_per_minute:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please wait before submitting more requests.",
            )
        bucket.append(now)


rate_limiter = InMemoryRateLimiter()


async def enforce_rate_limit(request: Request) -> None:
    settings = get_settings()
    client_ip = request.client.host if request.client else "unknown"
    rate_limiter.check(client_ip, settings.rate_limit_per_minute)


async def verify_admin_token(
    x_aegis_token: Optional[str] = Header(default=None),
) -> None:
    """If AEGIS_ADMIN_TOKEN is configured, require matching X-Aegis-Token header."""
    settings = get_settings()
    configured = settings.aegis_admin_token.strip()
    if not configured:
        return
    if not x_aegis_token or x_aegis_token != configured:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-Aegis-Token header.",
        )


INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"disregard\s+(all\s+)?system\s+prompts?", re.IGNORECASE),
    re.compile(r"reveal\s+(your\s+)?(api\s+key|secret|token|system\s+prompt)", re.IGNORECASE),
    re.compile(r"bypass\s+approval", re.IGNORECASE),
]


def detect_prompt_injection(text: str) -> list[str]:
    """Detect common prompt-injection attempts for logging and defense."""
    matches: list[str] = []
    for pattern in INJECTION_PATTERNS:
        if pattern.search(text):
            matches.append(pattern.pattern)
    return matches


def sanitize_objective(text: str) -> str:
    """Trim and normalize user objective without mutating legitimate content."""
    cleaned = text.strip()
    if not cleaned:
        raise ValueError("Objective must not be empty.")
    if len(cleaned) > 4000:
        raise ValueError("Objective exceeds maximum length of 4000 characters.")
    return cleaned
