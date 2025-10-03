# EventEye Deployment Script for Windows PowerShell
# This script automates the deployment process for EventEye

param(
    [Parameter(Position=0)]
    [ValidateSet("check", "install", "build", "deploy", "verify")]
    [string]$Command = "deploy"
)

# Colors for output
$ErrorColor = "Red"
$SuccessColor = "Green"
$WarningColor = "Yellow"
$InfoColor = "Cyan"

function Write-Status {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor $InfoColor
}

function Write-Success {
    param([string]$Message)
    Write-Host "[SUCCESS] $Message" -ForegroundColor $SuccessColor
}

function Write-Warning {
    param([string]$Message)
    Write-Host "[WARNING] $Message" -ForegroundColor $WarningColor
}

function Write-Error {
    param([string]$Message)
    Write-Host "[ERROR] $Message" -ForegroundColor $ErrorColor
}

function Test-Prerequisites {
    Write-Status "Checking prerequisites..."
    
    # Check Node.js
    try {
        $nodeVersion = node --version
        $versionNumber = [int]($nodeVersion -replace 'v(\d+)\..*', '$1')
        if ($versionNumber -lt 18) {
            Write-Error "Node.js version 18+ is required. Current version: $nodeVersion"
            exit 1
        }
    }
    catch {
        Write-Error "Node.js is not installed. Please install Node.js 18+ from https://nodejs.org/"
        exit 1
    }
    
    # Check Firebase CLI
    try {
        firebase --version | Out-Null
    }
    catch {
        Write-Error "Firebase CLI is not installed. Please run: npm install -g firebase-tools"
        exit 1
    }
    
    # Check if logged in to Firebase
    try {
        firebase projects:list | Out-Null
    }
    catch {
        Write-Error "You are not logged in to Firebase. Please run: firebase login"
        exit 1
    }
    
    Write-Success "Prerequisites check passed!"
}

function Install-Dependencies {
    Write-Status "Installing frontend dependencies..."
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to install frontend dependencies"
        exit 1
    }
    
    Write-Status "Installing function dependencies..."
    Set-Location functions
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to install function dependencies"
        exit 1
    }
    Set-Location ..
    
    Write-Success "Dependencies installed successfully!"
}

function Build-Project {
    Write-Status "Building frontend..."
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Frontend build failed"
        exit 1
    }
    
    Write-Status "Building Cloud Functions..."
    Set-Location functions
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Functions build failed"
        exit 1
    }
    Set-Location ..
    
    Write-Success "Build completed successfully!"
}

function Deploy-Firebase {
    Write-Status "Deploying to Firebase..."
    
    firebase deploy
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Deployment failed"
        exit 1
    }
    
    Write-Success "Deployment completed successfully!"
}

function Test-Deployment {
    Write-Status "Verifying deployment..."
    
    # Get project info
    $projectId = firebase use --quiet
    
    if ($projectId) {
        Write-Success "Project ID: $projectId"
        Write-Success "Frontend URL: https://$projectId.web.app"
        Write-Success "Functions URL: https://us-central1-$projectId.cloudfunctions.net"
        
        # Test if hosting is accessible
        try {
            $response = Invoke-WebRequest -Uri "https://$projectId.web.app" -Method Head -UseBasicParsing
            if ($response.StatusCode -eq 200) {
                Write-Success "Frontend is accessible!"
            }
        }
        catch {
            Write-Warning "Frontend might not be accessible yet. Please wait a few minutes."
        }
    }
    else {
        Write-Error "Could not determine project ID"
    }
}

function Start-Deployment {
    Write-Host @"

    ███████╗██╗   ██╗███████╗███╗   ██╗████████╗███████╗██╗   ██╗███████╗
    ██╔════╝██║   ██║██╔════╝████╗  ██║╚══██╔══╝██╔════╝╚██╗ ██╔╝██╔════╝
    █████╗  ██║   ██║█████╗  ██╔██╗ ██║   ██║   █████╗   ╚████╔╝ █████╗  
    ██╔══╝  ╚██╗ ██╔╝██╔══╝  ██║╚██╗██║   ██║   ██╔══╝    ╚██╔╝  ██╔══╝  
    ███████╗ ╚████╔╝ ███████╗██║ ╚████║   ██║   ███████╗   ██║   ███████╗
    ╚══════╝  ╚═══╝  ╚══════╝╚═╝  ╚═══╝   ╚═╝   ╚══════╝   ╚═╝   ╚══════╝
    
    Certificate Automation System - Windows Deployment Script

"@ -ForegroundColor Magenta
    
    Test-Prerequisites
    Install-Dependencies
    Build-Project
    Deploy-Firebase
    Test-Deployment
    
    Write-Host ""
    Write-Success "🎉 EventEye has been deployed successfully!"
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor White
    Write-Host "1. Configure Firebase Authentication providers in the console"
    Write-Host "2. Set up SendGrid API key: firebase functions:config:set sendgrid.api_key=`"your_key`""
    Write-Host "3. Set up Twilio (optional): firebase functions:config:set twilio.account_sid=`"sid`" twilio.auth_token=`"token`""
    Write-Host "4. Test the application by creating an event and generating certificates"
    Write-Host ""
}

# Main script execution
switch ($Command) {
    "check" {
        Test-Prerequisites
    }
    "install" {
        Install-Dependencies
    }
    "build" {
        Build-Project
    }
    "deploy" {
        Start-Deployment
    }
    "verify" {
        Test-Deployment
    }
    default {
        Write-Host "Usage: .\deploy.ps1 [check|install|build|deploy|verify]" -ForegroundColor White
        Write-Host ""
        Write-Host "Commands:" -ForegroundColor White
        Write-Host "  check   - Check prerequisites only"
        Write-Host "  install - Install dependencies only"  
        Write-Host "  build   - Build project only"
        Write-Host "  deploy  - Full deployment (default)"
        Write-Host "  verify  - Verify deployment only"
    }
}