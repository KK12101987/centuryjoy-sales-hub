@echo off
set SESSION_SECRET=testsecret1234567890abc
set NODE_ENV=development
cd "%~dp0"
npx vercel dev --listen 3001