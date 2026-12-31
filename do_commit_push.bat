@echo off
setlocal
cd /d e:\Kushal\ai projects\Century Joy Complete Dashboard
git reset HEAD
git add src\utils\auth.js api\auth.js .gitignore src\data\rmDirectory.json tests\regression.test.mjs api\_store.js sync_governance_payload.json
git commit -m "fix remove Arindam bypass and update Suvra email"
git push origin master
endlocal