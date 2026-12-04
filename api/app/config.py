"""Reads a .env file so no shell sourcing is needed. Real environment variables always win."""
import os
from pathlib import Path


def parse_env(text: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[len("export "):].lstrip()
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        if key:
            out[key] = value
    return out


def load_env(paths: list[Path] | None = None) -> None:
    """Looks in api/.env, then the repository's main .env."""
    here = Path(__file__).resolve().parent
    for path in paths if paths is not None else [here.parent / ".env", here.parent.parent / ".env"]:
        if path.is_file():
            for key, value in parse_env(path.read_text(encoding="utf-8-sig")).items():
                os.environ.setdefault(key, value)
