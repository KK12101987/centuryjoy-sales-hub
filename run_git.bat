@echo off
set PROJECT_DIR=E:\Kushal\ai projects\Century Joy Complete Dashboard
cd /d %PROJECT_DIR%
git add src\utils\auth.js api\auth.js .gitignore src\data\rmDirectory.json tests\regression.test.mjs api\_store.js sync_governance_payload.json
git commit -m "fix remove Arindam bypass and update Suvra email"
git push origin master