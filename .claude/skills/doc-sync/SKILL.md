---
name: doc-sync
description: Automatically update documentation when security-sensitive changes are made
type: reference
---

# Documentation Sync Skill

This skill automatically updates documentation files (Architecture.md, Decisions.md, Flow.md, Handover.md, MEMORY.md) when security-sensitive changes are made to the codebase, particularly around authentication, password handling, and security credentials.

## Usage

Use this skill when:
- Security credentials (passwords, API keys, tokens) are changed
- Authentication flows are modified
- RBAC permissions are updated
- DRM/anti-tamper mechanisms change

## Key Documentation Updates

The skill maintains these files:
- `Architecture.md` - High-level system architecture
- `Decisions.md` - Security and implementation decisions
- `Flow.md` - Data and user flow diagrams
- `Handover.md` - Detailed implementation notes
- `MEMORY.md` - Project memory and conventions

## Password Change Updates

When passwords change from hardcoded values (like `123456`) to auto-generated values, the skill updates:

1. **Architecture.md line 37**: `/api/auth (Scrypt Login, Auto-Generated Password Reset, HttpOnly Session)`

2. **Flow.md line 12**: `Manager/Captain on auto-generated password ──► Password Reset Challenge`

3. **Handover.md & Decisions.md**: Section 69/Decision 082:
   - Title change from "Default Password (123456)" to "Auto-Generated Password"
   - Implementation details updated to reference `generateTemporaryPassword()` function
   - Verification references auto-generated passwords instead of `123456`

4. **MEMORY.md**:
   - Seed user initial password reference
   - Known issues updated

## Integration

Run after completing security-sensitive changes:
- Check Architecture.md for architecture references
- Check Flow.md for flow diagram comments
- Check Decisions.md for decision records
- Check Handover.md for implementation notes
- Update MEMORY.md for recent work summary

## Pattern

To update documentation for a security change:

1. Identify affected documentation files using grep for the old value
2. Update Architecture.md if it references authentication/security
3. Update Flow.md if it shows user/data flows involving the change
4. Update Handover.md with implementation details
5. Update Decisions.md with formal decision records
6. Update MEMORY.md with recent work summary