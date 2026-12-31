from __future__ import annotations

from collections import deque
from statistics import quantiles
from time import monotonic


_latencies = deque(maxlen=10000)
_provider_errors = 0
_cache_hits = 0
_lookups = 0


def observe_lookup(duration_seconds: float, cache_hit: bool = False) -> None:
    global _cache_hits, _lookups
    _latencies.append(duration_seconds)
    _lookups += 1
    _cache_hits += int(cache_hit)


def observe_provider_error() -> None:
    global _provider_errors
    _provider_errors += 1


def snapshot() -> dict:
    values = sorted(_latencies)
    p95 = values[int(len(values) * 0.95) - 1] if values else 0.0
    p50 = values[int(len(values) * 0.50) - 1] if values else 0.0
    return {
        "lookups": _lookups,
        "cache_hit_rate": (_cache_hits / _lookups) if _lookups else 0.0,
        "provider_errors": _provider_errors,
        "latency_p50_ms": round(p50 * 1000, 3),
        "latency_p95_ms": round(p95 * 1000, 3),
    }


def redact_log_line(value: str) -> str:
    import re
    return re.sub(r"\b\d{8,14}\b", "[REDACTED_GTIN]", value)
