# [Feature] Per-app mute from the audio screen

**Decisions:** D-2
**Surface:** audio screen, mixer row
**Visual:** new states
**Data:** settings.yaml apps[].muted — additive
**Depends on:** nothing

## Why

Muting the whole device to silence one app loses every other stream, and the
only workaround is the OS mixer.

## In scope

- Each app row carries a mute toggle that silences that app only.
- The muted state survives a restart.

## Out of scope

- Per-app volume. Confirmed with the owner: mute only, this card.
- Observability: no metric, agreed as not needed for a local tool.

## Options considered

- Decided: a boolean per app in settings.yaml, defaulted false.
- Rejected: a separate mutes.yaml, because two files for one setting drift.

## Acceptance Criteria

- **AC1:** Toggling mute on an app row silences only that app's stream, checked by `bun test ./src/audio --isolate`.
- **AC2:** The muted toggle measures at least 3:1 against --surface-card in both themes, from computed styles.
- **AC3:** A settings file written before this change parses with every app unmuted and nothing else altered.
