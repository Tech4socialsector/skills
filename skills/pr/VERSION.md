# Source

`SKILL.md`, `CREDITS.md` and `agents/openai.yaml` are the **`pr` skill by Matt Pocock (AI Hero)**,
copied unchanged from
<https://github.com/mattpocock/skills/tree/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/pr>
at commit `fe3b143` (2026-11-30). Licensed under MIT; see `LICENSE.md` (© 2026 Matt Pocock).
The Summary section credits Dex Horthy's `show-me` skill; see `CREDITS.md`.

Explainer: <https://www.aihero.dev/skills-pr>

**Don't edit these files.** Put team-specific PR rules somewhere else.

`SKILL.md` mentions `GLOSSARY.md` (a project's domain-language file). If a project has none,
the skill still works; Claude just uses the code's own names.

To update to a newer upstream commit:

```bash
SHA=<new full commit SHA>
for f in SKILL.md CREDITS.md agents/openai.yaml; do
  curl -fsSL "https://raw.githubusercontent.com/mattpocock/skills/$SHA/skills/engineering/pr/$f" -o "$f"
done
```

Then update the commit above, add a CHANGELOG entry, and bump the version in
`.claude-plugin/plugin.json`.
