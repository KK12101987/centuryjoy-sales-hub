# Century Joy Complete Dashboard — Project Memory

## Project Overview
Century Joy Complete Dashboard is a React 18 + Vite sales operations dashboard for Century Plyboards. Deployed on Vercel with serverless functions (`api/`). Features role-based access control (RBAC), cloud-synced state (localStorage/IndexedDB), and public module release controller.

**GitHub**: `KK12101987/centuryjoy-sales-hub` (private)
**Vercel project**: `centuryjoy-sales-hub`
**Main branch**: `master`

## User Profile
- **Name**: Kushal (KK12101987 on GitHub)
- **Role**: Developer & Super Admin (full access)
- **Email**: kushal.centuryply@gmail.com
- **Preferences**: Concise responses, no emojis unless asked, prefers editing existing files over creating new ones, direct answers over explanations

## Key Technical Stack
- **Frontend**: React 18, Vite, React.lazy code-splitting
- **Backend**: Vercel serverless functions (`api/auth.js`, `api/mutate.js`, `api/users.js`, `api/_store.js`, `api/_security.js`)
- **Auth**: Scrypt password hashing, session cookies, mandatory password change on first login (`requiresPasswordChange`, `challengeToken`)
- **State**: Cloud-synced via localStorage/IndexedDB, `century_public_modules_config_v2`, `century_active_module_v2`
- **DRM**: Secure fetch with watermark integrity verification (Rule 22 anti-tamper)

## RBAC Roles
| Role | Permissions | Standard Modules |
|------|-------------|------------------|
| admin | Full access | all |
| manager | Team-scoped L2/Prod/QA | consolidated, divisions, l2, productivity, qa |
| captain | Pod-scoped | productivity, qa |
| rm | Self-scoped | l2, productivity, qa |
| auditor | QA audits (self or all) | productivity, qa |
| viewer | Read-only | consolidated |
| **hr_trainer** | Training management | **training, users** |

## Recent Major Work (Dec 2026)
**HR/Trainer Role + Training Module** — Added `hr_trainer` role with Training Dashboard (3 tabs: Training Batches, RM Induction, Employee Lifecycle).
- Seed user: `pradip.centuryply@gmail.com` (Pradip Chakraborty), initial auto-generated password
- Backend: `training_batch_save`, `hr_induct_rm`, `hr_update_employee` mutations in `api/mutate.js`
- Frontend: `TrainingDashboard.jsx` (new), route in `App.jsx`, module in `DevModuleControlModal.jsx`, role in `UserManagement.jsx`
- Auth fixes: `vite.config.js` middleware now parses `application/x-www-form-urlencoded`, `isManagerOrCaptain` checks updated in `api/auth.js` and `ChangeDefaultPasswordModal.jsx`
- Version bumped to `1.0.1` on `feat/hr-trainer-pr-v2` branch for PR #1 (created manually on GitHub, Vercel deployment Ready)

## Seed Users (from `api/_store.js`)
- **kushal.centuryply@gmail.com** — admin, protected, custom hash
- **tanmoykar.centuryply@gmail.com** — admin, custom hash
- **niladri.bhadra@centuryply.com** — manager
- **surajit.laha@centuryply.com** — manager
- **arijit.nath@centuryply.com** — manager
- **amit.singal@centuryply.com** — manager (field ops)
- **Captains**: arshi.jamal, nasima.banu, pallabi.chura, ranjana.mohajan, shiuli.bhattacharjee, silpa.palchina (inactive)
- **nabonita.roy@centuryply.com** — admin (QA)
- **arpan.ghosh@centuryply.com** — manager (QA)
- **pradip.centuryply@gmail.com** — **hr_trainer** (NEW), permittedModules: `['training']`, trainingBatches in qaOps
- **arindam.centuryply@gmail.com** — auditor (QA)
- **sayanbanik.centuryply@gmail.com** — auditor (self)
- **arnabcenturyply2024@gmail.com** — auditor (self)
- **admin@centuryply.com** — admin (Executive Leadership)
- **RM accounts** — synced from `rmDirectory.json` (Digital Joy Team)

## Module System
Public modules controlled via `century_public_modules_config_v2` (governance) and `century_active_module_v2` (active module).
Default enabled: `l2: true, training: true` (others false).
Dev Module Control Modal presets: L2 Only, All On, All Off — all include `training` now.

## Git / Deployment Workflow
- **Branch for PR**: `feat/hr-trainer-pr-v2` (commit `322f2e1` — version bump only, identical code to `master` at `ec2cd35`)
- **Identical branch**: `feat/hr-trainer-training-module` @ `ec2cd35` (same as master, should be deleted)
- **Vercel**: Auto-deploys from `master` push; PRs get Preview deployments
- **PR #1**: `feat/hr-trainer-pr-v2` → `master`, Vercel Bot "Deployment: Ready", mergeable
- **gh CLI**: Authenticated via PAT (fine-grained, stored in keyring). Device flow failed.

## Known Issues / Technical Debt
1. `feat/hr-trainer-training-module` branch is identical to `master` — redundant, delete it
2. Exposed PAT in chat history — should be revoked/rotated after PR tasks
3. Local dev password for `pradip.centuryply@gmail.com` was changed during testing; Vercel seed uses auto-generated password until first login
4. No automated tests for new training mutations
5. `api/_store.js` has hardcoded governance sync version (`2026-12-10-pradip-hr-sync`)

## Important Files Reference
- `vite.config.js:14-23` — localApiPlugin middleware (form data parsing fix)
- `api/auth.js:186` — isManagerOrCaptain includes hr_trainer
- `api/_store.js:168` — hr_trainer seed user
- `src/utils/auth.js` — ROLES enum, ROLE_DEFINITIONS, getRoleStandardModules
- `src/App.jsx` — TrainingDashboard lazy import + route
- `src/components/Training/TrainingDashboard.jsx` — 3-tab training UI
- `src/components/UserManagement/UserManagement.jsx` — HR_TRAINER in dropdown, training module
- `src/components/Common/DevModuleControlModal.jsx` — training in presets
- `src/components/Common/ChangeDefaultPasswordModal.jsx:15-16` — HR_TRAINER password change
- `pr_body.md` — PR description with test plan checklist

## Preferences & Conventions
- Commit messages: concise, focus on "why", end with `Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>`
- PR descriptions: end with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`
- No emojis in code/commits unless requested
- Edit > create new files
- No comments unless non-obvious WHY
- Validate at system boundaries only (user input, external APIs)