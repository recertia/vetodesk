# ConfigController State Machine Contract

**Sole owner of active configuration.**

## Slots
- `current`
- `previous`

## Rules
- Atomic load at bar boundary after signature/hash verification and dry-run.
- Rollback to `previous` on decision-log mismatch, hard-limit breach, or operator command.
- Config load + dry-run < 50 ms.

## Degraded modes
- Gate unreachable → last certified config (auto-resume).
- Signature/hash failure → reject candidate, stay on current/previous.
- Decision-log write failure → halt new entries (operator clear).

This contract is versioned with the schemas.
