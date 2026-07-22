# Shift Management Tool - Start Script (PowerShell)
# Starts both backend and frontend servers

Write-Host "🚀 Starting Shift Management Tool..." -ForegroundColor Cyan
Write-Host ""

# Check if Python is installed
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Python is not installed. Please install Python first." -ForegroundColor Red
    exit 1
}

# Check if Node.js is installed
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Node.js is not installed. Please install Node.js first." -ForegroundColor Red
    exit 1
}

# Start Backend
Write-Host "📡 Starting Backend Server..." -ForegroundColor Blue
Set-Location shift_backend

# Check if virtual environment exists, create if not
if (-not (Test-Path ".venv")) {
    Write-Host "Creating Python virtual environment..."
    python -m venv .venv
}

# Activate virtual environment and install dependencies
& .\.venv\Scripts\Activate.ps1
pip install -q -r requirements.txt

# Start backend server in background
$backendDir = $PWD.Path
$backendJob = Start-Job -ScriptBlock {
    Set-Location $using:backendDir
    & .\.venv\Scripts\python.exe server.py
}

Set-Location ..

Write-Host "✅ Backend started on http://localhost:8080" -ForegroundColor Green
Write-Host ""

# Wait a moment for backend to start
Start-Sleep -Seconds 2

# Start Frontend
Write-Host "🎨 Starting Frontend Server..." -ForegroundColor Blue
Set-Location shift_frontend

# Install dependencies if node_modules doesn't exist
if (-not (Test-Path "node_modules")) {
    Write-Host "Installing frontend dependencies..."
    npm install
}

# Start frontend server in background
$frontendDir = $PWD.Path
$frontendJob = Start-Job -ScriptBlock {
    Set-Location $using:frontendDir
    npm run dev
}

Set-Location ..

Write-Host "✅ Frontend started on http://localhost:5173" -ForegroundColor Green
Write-Host ""
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
Write-Host "🌟 Shift Management Tool is running!" -ForegroundColor Cyan
Write-Host ""
Write-Host "   Backend:  http://localhost:8080"
Write-Host "   Frontend: http://localhost:5173"
Write-Host "   API Docs: http://localhost:8080/docs"
Write-Host "   MCP:      http://localhost:8080/mcp/sse  (IBM Bob)"
Write-Host ""
Write-Host "Press Ctrl+C to stop all servers"
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Monitor jobs and display output
try {
    while ($true) {
        Receive-Job -Job $backendJob
        Receive-Job -Job $frontendJob

        if ($backendJob.State -eq 'Failed' -or $frontendJob.State -eq 'Failed') {
            Write-Host "❌ One of the servers failed to start" -ForegroundColor Red
            break
        }

        Start-Sleep -Seconds 1
    }
}
finally {
    Write-Host ""
    Write-Host "Shutting down servers..." -ForegroundColor Yellow
    Stop-Job -Job $backendJob, $frontendJob
    Remove-Job -Job $backendJob, $frontendJob
}

# Made with Bob
