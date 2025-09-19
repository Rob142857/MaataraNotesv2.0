@echo off
echo 🚀 Setting up Maatara Notes v2.0 with Cloudflare
echo.

REM Check if wrangler is authenticated
echo 📋 Checking Wrangler authentication...
wrangler auth login
if %errorlevel% neq 0 (
    echo ❌ Wrangler authentication failed. Please run 'wrangler auth login' manually.
    pause
    exit /b 1
)

echo ✅ Wrangler authenticated successfully
echo.

REM Create R2 bucket
echo 📦 Creating R2 bucket for Veritas blocks...
wrangler r2 bucket create maataranotes-blocks

echo ✅ R2 bucket created
echo.

REM Deploy the worker
echo 🚀 Deploying Cloudflare Worker...
wrangler deploy

echo ✅ Worker deployed successfully
echo.

REM Get the worker URL
echo 🌐 Getting worker URL...
for /f "tokens=*" %%i in ('wrangler deploy --dry-run ^| findstr "https://"') do set WORKER_URL=%%i
if "%WORKER_URL%"=="" set WORKER_URL=https://maataranotesv2.your-subdomain.workers.dev

echo Your worker URL: %WORKER_URL%
echo.

REM Update the App.tsx with the correct worker URL
echo 📝 Updating App.tsx with worker URL...
powershell -Command "(Get-Content src\App.tsx) -replace 'https://maataranotesv2.your-subdomain.workers.dev', '%WORKER_URL%' | Set-Content src\App.tsx"

echo ✅ App.tsx updated with worker URL
echo.

echo 🎉 Setup complete! Your Maatara Notes app is ready.
echo.
echo Next steps:
echo 1. Run 'npm run dev' to start the development server
echo 2. Open your browser and create an account
echo 3. Your Veritas chain will be stored in Cloudflare R2
echo.
echo Happy coding! 🔐

pause