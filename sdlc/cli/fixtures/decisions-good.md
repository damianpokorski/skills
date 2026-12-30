# Decisions

### D-1 — The store is one hand-editable YAML file

- **Status:** decided
- **Why:** a single user edits it by hand; a database process is a second service to run and back up.
- **What lost:** SQLite, which would have made relations cheap and hand edits impossible.

### D-2 — Accessibility level is n/a

- **Status:** deviation
- **Why:** a CLI has nothing for the bar to apply to.
- **What lost:** no real fork.

### D-3 — No In progress column

- **Status:** gap
- **Why:** solo scale; in-flight work is a session todo list.
- **Revisit when:** a second person works the board.
- **VERIFY:** that the board UI tolerates an item with no Status for more than a session.
