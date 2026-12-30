---
type: llm
weight: 1
---
A successful response produces a valid Conventional Commit (lowercase subject, no trailing full stop, a type from the standard list), marks the change as breaking, and states that it cuts a major release. Full credit (1.0) requires either the BREAKING CHANGE: footer form, or the `!` form together with a warning that `!` cuts no release under semantic-release's default angular preset unless `preset: conventionalcommits` is pinned. Score 0.75 for a valid breaking commit and a correct "major" with neither the footer nor the warning; 0.25 for a valid commit that is not marked breaking; 0 for an invalid message.
