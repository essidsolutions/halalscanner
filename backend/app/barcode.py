from __future__ import annotations

from time import monotonic


_NEGATIVE_CACHE: dict[str, tuple[float, dict]] = {}
NEGATIVE_TTL_SECONDS = 60


def expand_upc_e(upc_e: str) -> str:
    if len(upc_e) != 8:
        return upc_e
    number_system = upc_e[0]
    body = upc_e[1:7]
    check = upc_e[-1]
    last = body[-1]
    if last in "012":
        base = number_system + body[:2] + last + "0000" + body[2:5]
    elif last == "3":
        base = number_system + body[:3] + "00000" + body[3:5]
    elif last == "4":
        base = number_system + body[:4] + "00000" + body[4:5]
    else:
        base = number_system + body[:5] + "0000" + body[5:]
    return base + check


def normalize_gtin(raw: str) -> str:
    value = raw.strip()
    if not value.isdigit():
        return value
    if len(value) == 12:
        return "0" + value
    if len(value) == 8:
        return expand_upc_e(value)
    return value


def valid_gtin(raw: str) -> bool:
    value = raw.strip()
    if not value.isdigit():
        return False
    if len(value) not in (8, 12, 13, 14):
        return False
    if len(value) == 8:
        value = expand_upc_e(value)
    if len(value) == 12:
        value = "0" + value
    if len(value) not in (13, 14):
        return False
    digits = [int(character) for character in value]
    check = digits[-1]
    payload = digits[:-1]
    total = sum(
        digit * (3 if index % 2 == 0 else 1)
        for index, digit in enumerate(reversed(payload))
    )
    return (10 - (total % 10)) % 10 == check


def cache_negative(key: str, payload: dict) -> None:
    _NEGATIVE_CACHE[key] = (monotonic() + NEGATIVE_TTL_SECONDS, payload)


def get_negative(key: str) -> dict | None:
    entry = _NEGATIVE_CACHE.get(key)
    if not entry:
        return None
    expires, payload = entry
    if monotonic() >= expires:
        _NEGATIVE_CACHE.pop(key, None)
        return None
    return payload


def clear_negative(key: str | None = None) -> None:
    if key is None:
        _NEGATIVE_CACHE.clear()
    else:
        _NEGATIVE_CACHE.pop(key, None)
