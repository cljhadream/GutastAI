@echo off
setlocal

set "page=%~dp0index.html"
if not exist "%page%" (
    echo Could not find index.html next to this script.
    pause
    exit /b 1
)

set "browser="
for %%B in (
    "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
    "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
    "%LocalAppData%\Google\Chrome\Application\chrome.exe"
    "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
    "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
) do if not defined browser if exist "%%~B" set "browser=%%~B"

if not defined browser goto open_default
set "PELICAN_PAGE_PATH=%page%"
set "page_url="
for /f "delims=" %%U in ('powershell.exe -NoProfile -Command "([uri]$env:PELICAN_PAGE_PATH).AbsoluteUri"') do set "page_url=%%U"
if not defined page_url goto open_default

rem Keep the autoplay preference scoped to the animation window's browser profile.
start "" "%browser%" "--user-data-dir=%TEMP%\PelicanRideBrowser" --autoplay-policy=no-user-gesture-required "--app=%page_url%"
exit /b %errorlevel%

:open_default
start "" "%page%"
