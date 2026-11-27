#!/usr/bin/env python3
"""Check installable skill contents and repository documentation."""
import os
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

import yaml

ROOT = Path(__file__).resolve().parents[1]
NAME = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")
LINK = re.compile(r"!?\[[^\]\n]*\]\(([^\s)]+)\)")
FENCE = re.compile(r"^\s*(`{3,}|~{3,})")


def links(path, boundary, errors):
    fence = None
    for line in path.read_text(encoding="utf-8").splitlines():
        match = FENCE.match(line)
        if match:
            marker = match.group(1)
            if fence is None:
                fence = marker
            elif marker[0] == fence[0] and len(marker) >= len(fence):
                fence = None
            continue
        if fence is not None:
            continue
        for raw in LINK.findall(line):
            url = urlsplit(raw)
            if url.scheme or url.netloc or not url.path:
                continue
            dest = (path.parent / unquote(url.path)).resolve()
            if not dest.is_relative_to(boundary.resolve()) or not dest.exists():
                errors.append(f"{path.relative_to(ROOT)}: invalid local link {raw}")


def skill_files(skill):
    # A contributor may have built an example in place.
    ignored = {"node_modules", "target", "dist", "dist-core", "__pycache__", "coverage"}
    for parent, dirs, files in os.walk(skill):
        dirs[:] = sorted(d for d in dirs if not d.startswith(".") and d not in ignored)
        for name in sorted(files):
            yield Path(parent) / name


def main():
    errors = []
    skills = sorted(p for p in (ROOT / "skills").iterdir() if p.is_dir() and not p.name.startswith("."))
    if not skills or (ROOT / "SKILL.md").exists():
        errors.append("Missing catalog or shadowing root SKILL.md")
    license_text = (ROOT / "LICENSE").read_bytes()
    seen = set()
    for skill in skills:
        entry = skill / "SKILL.md"
        try:
            raw = entry.read_text(encoding="utf-8")
            parts = raw.split("\n---\n", 1)
            if not raw.startswith("---\n") or len(parts) != 2 or not parts[1].strip():
                raise ValueError("missing frontmatter or body")
            meta = yaml.safe_load(parts[0][4:])
            if not isinstance(meta, dict):
                raise ValueError("frontmatter must be a mapping")
            name, desc = meta.get("name"), meta.get("description")
            if not isinstance(name, str) or not NAME.fullmatch(name) or len(name) > 64 or name != skill.name or name in seen:
                raise ValueError("invalid, duplicate or mismatched skill name")
            seen.add(name)
            if not isinstance(desc, str) or not desc.strip() or len(desc) > 1024:
                raise ValueError("description must contain 1–1024 characters")
            if meta.get("license") != "Apache-2.0" or (skill / "LICENSE").read_bytes() != license_text:
                raise ValueError("license declaration and bundled LICENSE must match the catalog")
            metadata = meta.get("metadata", {})
            if not isinstance(metadata, dict) or not all(isinstance(k, str) and isinstance(v, str) for k, v in metadata.items()):
                raise ValueError("metadata keys and values must be strings")
            if metadata.get("internal", "").lower() in {"true", "1"}:
                raise ValueError("catalog skill hidden from normal discovery")
            if not re.fullmatch(r"\d+\.\d+\.\d+", metadata.get("version", "")):
                raise ValueError("catalog requires semantic metadata.version")
        except (OSError, ValueError, yaml.YAMLError) as exc:
            errors.append(f"{skill.name}: {exc}")
        for path in skill_files(skill):
            if path.name == "SKILL.md" and path != entry:
                errors.append(f"{path.relative_to(ROOT)}: nested skill")
            if path.suffix == ".md":
                links(path, skill, errors)
            if path.parent != skill / "assets/diagrams":
                continue
            if path.suffix == ".dot" and not path.with_suffix(".svg").is_file():
                errors.append(f"{path.relative_to(ROOT)}: missing rendered SVG")
            if path.suffix == ".svg":
                try:
                    if ET.parse(path).getroot().tag != "{http://www.w3.org/2000/svg}svg":
                        raise ValueError("not SVG")
                    if not path.with_suffix(".dot").is_file():
                        raise ValueError("missing editable DOT source")
                except (ValueError, ET.ParseError) as exc:
                    errors.append(f"{path.relative_to(ROOT)}: {exc}")
        print(f"Checked {skill.name}")
    for md in ROOT.glob("*.md"):
        links(md, ROOT, errors)
    if errors:
        print("\n".join(f"ERROR: {e}" for e in errors), file=sys.stderr)
        return 1
    print(f"Validated {len(skills)} skills: metadata, licenses, local links and diagram pairs OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
