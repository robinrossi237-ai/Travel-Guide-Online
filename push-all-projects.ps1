$Owner = "robinrossi237-ai"
$Root = "D:\PROJECTS"

Set-Location $Root

Get-ChildItem -Directory | Where-Object {
    $_.Name -notlike ".*"
} | ForEach-Object {

    $ProjectPath = $_.FullName
    $ProjectName = $_.Name

    # Convert folder name to GitHub-friendly repository name
    $RepoName = $ProjectName -replace '[^a-zA-Z0-9._-]', '-'
    $RepoName = $RepoName -replace '-+', '-'
    $RepoName = $RepoName.Trim('-')

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "PROJECT: $ProjectName" -ForegroundColor Cyan
    Write-Host "REPO:    $Owner/$RepoName" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan

    Set-Location $ProjectPath

    # Skip completely empty folders
    $Files = Get-ChildItem -Force -File -Recurse -ErrorAction SilentlyContinue

    if ($Files.Count -eq 0) {
        Write-Host "SKIPPED: Folder is empty." -ForegroundColor Yellow
        Set-Location $Root
        return
    }

    # Initialize Git if necessary
    if (-not (Test-Path ".git")) {
        git init
    }

    # Check if GitHub repository exists
    gh repo view "$Owner/$RepoName" *> $null

    if ($LASTEXITCODE -ne 0) {

        Write-Host "Creating GitHub repository..." -ForegroundColor Yellow

        gh repo create "$Owner/$RepoName" --public

        if ($LASTEXITCODE -ne 0) {
            Write-Host "FAILED: Could not create repository." -ForegroundColor Red
            Set-Location $Root
            return
        }
    }
    else {
        Write-Host "Repository already exists." -ForegroundColor Green
    }

    # Add files
    git add .

    # Check whether there is anything to commit
    git diff --cached --quiet

    if ($LASTEXITCODE -eq 0) {
        Write-Host "Nothing new to commit." -ForegroundColor Yellow
    }
    else {
        git commit -m "Initial commit"
    }

    # Make main the default branch
    git branch -M main

    # Configure GitHub remote
    $RemoteUrl = "https://github.com/$Owner/$RepoName.git"

    git remote get-url origin *> $null

    if ($LASTEXITCODE -ne 0) {
        git remote add origin $RemoteUrl
    }
    else {
        git remote set-url origin $RemoteUrl
    }

    # Check that a commit exists before pushing
    git rev-parse HEAD *> $null

    if ($LASTEXITCODE -ne 0) {
        Write-Host "SKIPPED: No Git commit exists." -ForegroundColor Yellow
        Set-Location $Root
        return
    }

    Write-Host "Pushing to GitHub..." -ForegroundColor Yellow

    git push -u origin main

    if ($LASTEXITCODE -eq 0) {
        Write-Host "SUCCESS: $RepoName" -ForegroundColor Green
    }
    else {
        Write-Host "FAILED TO PUSH: $RepoName" -ForegroundColor Red
    }

    Set-Location $Root
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "DONE - ALL PROJECTS PROCESSED" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green