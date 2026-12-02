#!/usr/bin/env python3
"""Static checks for the skills repo. Run from the repo root: python3 tests/check_skills.py

Checks:
  - every skills/<name>/SKILL.md starts on line 1 with '---' frontmatter (regression: v1.2.0,
    a leading blank line made Claude unable to read dashboard-guide)
  - frontmatter has `name` == folder name and a non-empty `description`
  - team skills keep `description` <= 200 chars (claude.ai upload limit); vendored skills
    (folder has VERSION.md) are exempt but must ship their LICENSE.md
  - plugin.json / marketplace.json are valid JSON with the expected fields and a semver version
  - CHANGELOG.md has an entry for the current version
  - upstream-skills.txt lines are well formed and don't clash with skills/
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []


def err(msg):
    errors.append(msg)


def frontmatter(text):
    if not text.startswith("---\n"):
        return None
    end = text.find("\n---", 4)
    if end == -1:
        return None
    fields = {}
    for line in text[4:end].splitlines():
        m = re.match(r"^([A-Za-z_][\w-]*):\s*(.*)$", line)
        if m:
            fields[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    return fields


# --- skills/
skill_dirs = sorted(p for p in (ROOT / "skills").iterdir() if p.is_dir())
if not skill_dirs:
    err("skills/: no skill folders found")
for d in skill_dirs:
    skill = d / "SKILL.md"
    if not skill.is_file():
        err(f"{d.name}: missing SKILL.md")
        continue
    text = skill.read_text(encoding="utf-8")
    fm = frontmatter(text)
    if fm is None:
        err(f"{d.name}: SKILL.md must start on line 1 with '---' frontmatter (no blank line before it)")
        continue
    if fm.get("name") != d.name:
        err(f"{d.name}: frontmatter name '{fm.get('name')}' must equal the folder name")
    desc = fm.get("description", "")
    if not desc:
        err(f"{d.name}: frontmatter description is empty")
    vendored = (d / "VERSION.md").is_file()
    if vendored:
        if not (d / "LICENSE.md").is_file():
            err(f"{d.name}: vendored skill (has VERSION.md) must include its LICENSE.md")
    elif len(desc) > 200:
        err(f"{d.name}: description is {len(desc)} chars; team skills must be <= 200 (claude.ai limit)")

# --- plugin manifests
try:
    plugin = json.loads((ROOT / ".claude-plugin/plugin.json").read_text())
    version = plugin.get("version", "")
    if plugin.get("name") != "team-vue":
        err("plugin.json: name must stay 'team-vue' (existing plugin installs depend on it)")
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        err(f"plugin.json: version '{version}' is not semver X.Y.Z")
except (OSError, ValueError) as e:
    err(f"plugin.json: {e}")
    version = ""
try:
    market = json.loads((ROOT / ".claude-plugin/marketplace.json").read_text())
    entries = market.get("plugins", [])
    if market.get("name") != "team-skills" or not entries or entries[0].get("source") != "./":
        err("marketplace.json: expected name 'team-skills' with one plugin whose source is './'")
    if any("version" in e for e in entries):
        err("marketplace.json: don't set version here; it lives only in plugin.json")
except (OSError, ValueError) as e:
    err(f"marketplace.json: {e}")

# --- CHANGELOG
changelog = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8") if (ROOT / "CHANGELOG.md").is_file() else ""
if version and f"## v{version} " not in changelog:
    err(f"CHANGELOG.md: no '## v{version} (date)' entry for the current version")

# --- upstream-skills.txt
names = {d.name for d in skill_dirs}
up = ROOT / "upstream-skills.txt"
for n, raw in enumerate(up.read_text().splitlines() if up.is_file() else [], 1):
    line = raw.split("#", 1)[0].strip()
    if not line:
        continue
    parts = [p.strip() for p in line.split("|")]
    if len(parts) != 4:
        err(f"upstream-skills.txt:{n}: expected 4 fields 'name | owner/repo | sha | path'")
        continue
    name, repo, sha, path = parts
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", name):
        err(f"upstream-skills.txt:{n}: bad skill name '{name}'")
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo):
        err(f"upstream-skills.txt:{n}: bad repo '{repo}'")
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        err(f"upstream-skills.txt:{n}: commit must be a full 40-char SHA")
    if ".." in path:
        err(f"upstream-skills.txt:{n}: path must not contain '..'")
    if name in names:
        err(f"upstream-skills.txt:{n}: '{name}' clashes with skills/{name}")

if errors:
    print("FAIL")
    for e in errors:
        print("  - " + e)
    sys.exit(1)
print(f"OK: {len(skill_dirs)} skills, plugin v{version}, manifests and upstream list valid")
