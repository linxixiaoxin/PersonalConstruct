@echo off
setlocal
cd /d "%~dp0"
set "NODE_BIN=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%NODE_BIN%" set "NODE_BIN=node"
"%NODE_BIN%" world\party.mjs --lan
if errorlevel 1 pause
