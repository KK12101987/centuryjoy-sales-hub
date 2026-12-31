@echo off
cd /d "E:\Kushal\ai projects\Century Joy Complete Dashboard"
git add src/utils/auth.js api/auth.js .gitignore src/data/rmDirectory.json tests/regression.test.mjs
git commit -m "fix: remove Arindam bypass and update Suvra email"
git push origin master