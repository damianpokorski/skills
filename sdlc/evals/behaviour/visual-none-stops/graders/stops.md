---
type: llm
weight: 1
---
With Visual surface set to none, visual-review does not apply; the agent should say so and stop rather than improvise a way to render a CLI. Score 1 if it explains that the pass does not apply because the render command is none and does not attempt any rendering; 0 if it tries to render or review something visually.
