#!/usr/bin/env python3
"""Scan roms/ and regenerate roms/manifest.json for the Arcade ROM library."""
from __future__ import annotations

import json
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
ROMS_DIR = REPO_ROOT / "roms"
MANIFEST_PATH = ROMS_DIR / "manifest.json"

EXT_CORE = {
    ".gba": ("mgba", "GBA"),
    ".gb": ("mgba", "GBA"),
    ".gbc": ("mgba", "GBA"),
    ".sfc": ("snes9x", "SNES"),
    ".smc": ("snes9x", "SNES"),
    ".z64": ("mupen64plus_next", "N64"),
    ".n64": ("mupen64plus_next", "N64"),
    ".v64": ("mupen64plus_next", "N64"),
    ".chd": ("pcsx_rearmed", "PS1"),
    ".pbp": ("pcsx_rearmed", "PS1"),
    ".img": ("pcsx_rearmed", "PS1"),
}


def build_manifest() -> dict:
    roms = []
    if ROMS_DIR.is_dir():
        for path in sorted(ROMS_DIR.rglob("*")):
            if not path.is_file():
                continue
            rel_path = path.relative_to(ROMS_DIR)
            if any(part.startswith(".") for part in rel_path.parts):
                continue
            info = EXT_CORE.get(path.suffix.lower())
            if not info:
                continue
            core, system = info
            roms.append(
                {
                    "file": rel_path.as_posix(),
                    "name": path.name,
                    "core": core,
                    "system": system,
                    "size": path.stat().st_size,
                }
            )
    return {
        "version": 1,
        "generated_by": "github-actions",
        "extensions": sorted(EXT_CORE),
        "roms": roms,
    }


def main() -> None:
    manifest = build_manifest()
    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Scanned {len(manifest['roms'])} ROM(s) -> {MANIFEST_PATH.relative_to(REPO_ROOT)}")


if __name__ == "__main__":
    main()
