---
name: auto-edit-loop
description: Pull, edit, test, fix flaws iteratively, and push changes back automatically
---

# Automated Edit, Test, Fix, and Push Workflow

When invoked with a task, follow this strict iterative loop:

1. **Sync**: Run `git pull origin <current-branch>` to ensure the repository is up to date.
2. **Implement**: Perform the requested edits/changes carefully.
3. **Test**: Run the build and test suite (`npm run build`, tests, etc.) to detect any flaws, compilation errors, or regressions.
4. **Iterate (Self-Correction)**:
   - If flaws or build errors are found, diagnose the root cause.
   - Correct the code immediately.
   - Re-run the tests/build.
   - Repeat this cycle until zero errors or flaws remain.
5. **Commit & Push**: Once all checks pass cleanly with no flaws:
   - Stage modified files specifically.
   - Create a clear commit message.
   - Push changes back to the remote repository (`git push origin <current-branch>`).
6. **Report**: Summarize what was done, the test results, and confirm the push was successful.
