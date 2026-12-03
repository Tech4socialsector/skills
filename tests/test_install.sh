#!/usr/bin/env bash
# Variables like SK and out are read inside the quoted conditions passed to check() (eval),
# which shellcheck cannot see.
# shellcheck disable=SC2034
# Behaviour tests for install.sh. Run from the repo root:  bash tests/test_install.sh
# Uses a throw-away HOME and a local "GitHub" repo; needs git, curl, tar and network access
# (upstream skills are downloaded from GitHub).
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT
PASS=0; FAIL=0
ok()   { echo "  PASS  $1"; PASS=$((PASS + 1)); }
bad()  { echo "  FAIL  $1"; FAIL=$((FAIL + 1)); }
check() { if eval "$2"; then ok "$1"; else bad "$1"; fi; }
G=(git -c user.name=ci -c user.email=ci@example.com -c init.defaultBranch=main)

team_skills=()
for d in "$ROOT"/skills/*/; do [ -f "$d/SKILL.md" ] && team_skills+=("$(basename "$d")"); done

# Fake GitHub: a plain repo holding the current working tree.
mkdir -p "$W/origin"
tar -C "$ROOT" --exclude=.git --exclude=node_modules -cf - . | tar -C "$W/origin" -xf -
"${G[@]}" -C "$W/origin" init -q && "${G[@]}" -C "$W/origin" add -A && "${G[@]}" -C "$W/origin" commit -qm "v-current"

H="$W/home"; mkdir -p "$H/.claude/skills/my-own"
printf -- '---\nname: my-own\ndescription: personal\n---\n' > "$H/.claude/skills/my-own/SKILL.md"
SK="$H/.claude/skills"

echo "1. Fresh install with the one-liner (curl ... | bash), run from an unrelated folder"
out="$(cd /tmp && HOME="$H" REPO_URL="$W/origin" bash < "$ROOT/install.sh" 2>&1)"
check "clones into ~/claude-skills" '[ -d "$H/claude-skills/.git" ]'
for s in "${team_skills[@]}"; do check "installs $s" '[ -f "$SK/$s/SKILL.md" ]'; done
check "installs upstream frappe-app-dev" '[ -f "$SK/frappe-app-dev/SKILL.md" ]'
check "personal skill untouched" 'grep -q "name: my-own" "$SK/my-own/SKILL.md"'
check "prints Done with version" 'grep -q "^Done: team skills v[0-9]" <<< "$out"'

echo "2. Update: new commit is pulled AND the updated installer is the one that runs (regression v1.3.2)"
sed -i.bak 's|^echo "Done: team skills|echo "MARKER-new-installer"; echo "Done: team skills|' "$W/origin/install.sh" && rm -f "$W/origin/install.sh.bak"
echo "<!-- updated -->" >> "$W/origin/skills/${team_skills[0]}/SKILL.md"
"${G[@]}" -C "$W/origin" commit -qam "v-next"
out="$(HOME="$H" bash "$H/claude-skills/install.sh" 2>&1)"
check "pulls the new commit" 'grep -q "<!-- updated -->" "$SK/${team_skills[0]}/SKILL.md"'
check "restarts with the updated install.sh" 'grep -q "MARKER-new-installer" <<< "$out"'

echo "3. A skill deleted from the repo is removed on the next install"
"${G[@]}" -C "$W/origin" rm -rq "skills/${team_skills[0]}" && "${G[@]}" -C "$W/origin" commit -qm "remove one"
HOME="$H" bash "$H/claude-skills/install.sh" >/dev/null 2>&1
check "removes ${team_skills[0]}" '[ ! -e "$SK/${team_skills[0]}" ]'
check "keeps the others" '[ -f "$SK/${team_skills[1]}/SKILL.md" ]'
check "still keeps personal skill" '[ -f "$SK/my-own/SKILL.md" ]'

echo "4. Local edits in the clone are never overwritten"
echo "local edit" >> "$H/claude-skills/README.md"
out="$(HOME="$H" bash "$H/claude-skills/install.sh" 2>&1)"
check "warns about local changes" 'grep -q "has local changes" <<< "$out"'
check "keeps the local edit" 'grep -q "local edit" "$H/claude-skills/README.md"'

echo "5. Upstream list: whole folders, malformed lines, name clashes, failed downloads"
R="$W/repo2"; mkdir -p "$R"
tar -C "$ROOT" --exclude=.git --exclude=node_modules -cf - . | tar -C "$R" -xf -
pin="$(grep -m1 '^frappe-app-dev' "$ROOT/upstream-skills.txt" | cut -d'|' -f3 | tr -d ' ')"
cat > "$R/upstream-skills.txt" <<EOF
frappe-app-dev | frappe/skills | $pin | skills/frappe-app-dev
review-ui-states | frappe/skills | $pin | skills/review-ui-states
${team_skills[1]} | frappe/skills | $pin | skills/ui-design
not a valid line
escape | frappe/skills | $pin | ../../etc
short-sha | frappe/skills | abc123 | skills/frappe-app-dev
EOF
T5="$W/t5"
out="$(SKIP_PULL=1 TARGET="$T5" bash "$R/install.sh" 2>&1)"
check "multi-file upstream skill installs its whole folder" '[ "$(find "$T5/review-ui-states" -type f | wc -l)" -gt 1 ]'
check "clash with a team skill is refused" 'grep -q "clashes with a team skill" <<< "$out"'
check "team skill kept on clash" 'grep -q "^name: ${team_skills[1]}$" "$T5/${team_skills[1]}/SKILL.md"'
check "malformed / ../ / short-SHA lines skipped" '[ "$(grep -c "skipped malformed line" <<< "$out")" -eq 3 ]'
check "no 'escape' skill created" '[ ! -e "$T5/escape" ]'
sed -i.bak 's|frappe/skills|frappe/no-such-repo-ci-test|' "$R/upstream-skills.txt" && rm -f "$R/upstream-skills.txt.bak"
out="$(SKIP_PULL=1 TARGET="$T5" bash "$R/install.sh" 2>&1)"
check "failed download keeps the earlier copy" '[ -f "$T5/frappe-app-dev/SKILL.md" ] && grep -q "kept the copy installed earlier" <<< "$out"'

echo "6. TARGET installs into one project"
SKIP_PULL=1 TARGET="$W/proj/.claude/skills" bash "$ROOT/install.sh" >/dev/null 2>&1
for s in "${team_skills[@]}"; do check "project gets $s" '[ -f "$W/proj/.claude/skills/$s/SKILL.md" ]'; done

echo "7. A skill installed by 'npx skills' (symlink into ~/.agents/skills) is replaced safely"
H7="$W/home7"; mkdir -p "$H7/.agents/skills/${team_skills[1]}" "$H7/.claude/skills"
printf -- '---\nname: %s\ndescription: npx copy\n---\nNPX-ORIGINAL\n' "${team_skills[1]}" > "$H7/.agents/skills/${team_skills[1]}/SKILL.md"
ln -s "../../.agents/skills/${team_skills[1]}" "$H7/.claude/skills/${team_skills[1]}"
SKIP_PULL=1 TARGET="$H7/.claude/skills" bash "$ROOT/install.sh" >/dev/null 2>&1
check "link replaced by the team copy" '[ ! -L "$H7/.claude/skills/${team_skills[1]}" ] && ! grep -q NPX-ORIGINAL "$H7/.claude/skills/${team_skills[1]}/SKILL.md"'
check "npx copy it pointed to is untouched" 'grep -q NPX-ORIGINAL "$H7/.agents/skills/${team_skills[1]}/SKILL.md"'

echo
echo "Result: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
