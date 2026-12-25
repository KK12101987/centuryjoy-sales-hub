## Summary
- Add new `hr_trainer` role to ALLOWED_ROLES across API handlers (mutate.js, users.js)
- Add Pradip Chakraborty as seed HR Trainer user in `_store.js`
- Implement training batch management (`training_batch_save`) with auto batch numbers
- Add HR RM onboarding (`hr_induct_rm`) with auto user creation, hierarchy sync, and default credentials
- Add employee lifecycle updates (`hr_update_employee`) for joining/leaving dates and status transitions
- Extend ROLES enum and ROLE_DEFINITIONS with HR_TRAINER config (badge, description, permissions)
- Enable `training` module in DEFAULT_PUBLIC_MODULES
- Update governance sync version

## Test plan
- [ ] Verify HR Trainer can access Training module
- [ ] Test training batch creation and management
- [ ] Test RM onboarding flow with HR Trainer
- [ ] Test employee lifecycle updates (joining/leaving dates)
- [ ] Verify role appears in User Management dropdown
- [ ] Verify training module appears in Dev Module Control

🤖 Generated with [Claude Code](https://claude.com/claude-code)