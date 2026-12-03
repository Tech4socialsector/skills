# Source

`SKILL.md` is the **`mobile-native` skill by Emil Kowalski**, copied unchanged from
<https://github.com/emilkowalski/skills/tree/f2a50de0df80919bea4a498af1c7d2b38bce5ebf/skills/mobile-native>
at commit `f2a50de` (2026-12-02). Licensed under MIT; see `LICENSE.md`.

**Don't edit this file.** Put team-specific mobile rules in our own skills (e.g.
`vue-architecture`, `dashboard-guide`).

The skill mentions two companion skills, `animate` (motion) and `animate-expo` (React Native),
from the same repo. They aren't part of this repo; `mobile-native` works without them.

To update to a newer upstream commit:

```bash
SHA=<new full commit SHA>
curl -fsSL "https://raw.githubusercontent.com/emilkowalski/skills/$SHA/skills/mobile-native/SKILL.md" -o SKILL.md
```

Then update the commit above, add a CHANGELOG entry, and bump the version in
`.claude-plugin/plugin.json`.
