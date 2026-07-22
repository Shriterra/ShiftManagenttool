# Restart Backend Script for Shift Management Tool
Write-Host "Restarting Shift Management Tool Backend..." -ForegroundColor Cyan

# Navigate to backend directory
Set-Location -Path "shift_backend"

# Check if database exists and remove it
if (Test-Path "shift.db") {
    Write-Host "Removing old database..." -ForegroundColor Yellow
    Remove-Item "shift.db" -Force
    Write-Host "Old database removed successfully!" -ForegroundColor Green
} else {
    Write-Host "No existing database found." -ForegroundColor Yellow
}

# Start the server
Write-Host "`nStarting backend server with fresh data..." -ForegroundColor Cyan
Write-Host "The server will automatically seed the database with:" -ForegroundColor White
Write-Host "  - 10 employees across L2/L3 levels" -ForegroundColor White
Write-Host "  - Shift timings: S1 (6AM-3PM), S2 (2PM-11PM), S3 (7AM-3PM), S4 (3PM-11PM), S5 (10PM-7AM)" -ForegroundColor White
Write-Host "`nPress Ctrl+C to stop the server when needed.`n" -ForegroundColor Yellow

& .\.venv\Scripts\python.exe server.py

# Made with Bob
