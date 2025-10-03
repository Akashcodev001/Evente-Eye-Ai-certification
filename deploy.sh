#!/bin/bash

# EventEye Deployment Script
# This script automates the deployment process for EventEye

set -e

echo "🚀 Starting EventEye Deployment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 18+ from https://nodejs.org/"
        exit 1
    fi
    
    NODE_VERSION=$(node --version | sed 's/v//' | cut -d. -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version 18+ is required. Current version: $(node --version)"
        exit 1
    fi
    
    # Check Firebase CLI
    if ! command -v firebase &> /dev/null; then
        print_error "Firebase CLI is not installed. Please run: npm install -g firebase-tools"
        exit 1
    fi
    
    # Check if logged in to Firebase
    if ! firebase projects:list &> /dev/null; then
        print_error "You are not logged in to Firebase. Please run: firebase login"
        exit 1
    fi
    
    print_success "Prerequisites check passed!"
}

# Install dependencies
install_dependencies() {
    print_status "Installing frontend dependencies..."
    npm install
    
    print_status "Installing function dependencies..."
    cd functions
    npm install
    cd ..
    
    print_success "Dependencies installed successfully!"
}

# Build the project
build_project() {
    print_status "Building frontend..."
    npm run build
    
    print_status "Building Cloud Functions..."
    cd functions
    npm run build
    cd ..
    
    print_success "Build completed successfully!"
}

# Deploy to Firebase
deploy_firebase() {
    print_status "Deploying to Firebase..."
    
    # Deploy everything
    firebase deploy
    
    print_success "Deployment completed successfully!"
}

# Verify deployment
verify_deployment() {
    print_status "Verifying deployment..."
    
    # Get project info
    PROJECT_ID=$(firebase use --quiet)
    
    if [ -n "$PROJECT_ID" ]; then
        print_success "Project ID: $PROJECT_ID"
        print_success "Frontend URL: https://$PROJECT_ID.web.app"
        print_success "Functions URL: https://us-central1-$PROJECT_ID.cloudfunctions.net"
        
        # Test if hosting is accessible
        if curl -s --head "https://$PROJECT_ID.web.app" | grep "200 OK" > /dev/null; then
            print_success "Frontend is accessible!"
        else
            print_warning "Frontend might not be accessible yet. Please wait a few minutes."
        fi
    else
        print_error "Could not determine project ID"
    fi
}

# Main deployment function
deploy() {
    echo "
    ███████╗██╗   ██╗███████╗███╗   ██╗████████╗███████╗██╗   ██╗███████╗
    ██╔════╝██║   ██║██╔════╝████╗  ██║╚══██╔══╝██╔════╝╚██╗ ██╔╝██╔════╝
    █████╗  ██║   ██║█████╗  ██╔██╗ ██║   ██║   █████╗   ╚████╔╝ █████╗  
    ██╔══╝  ╚██╗ ██╔╝██╔══╝  ██║╚██╗██║   ██║   ██╔══╝    ╚██╔╝  ██╔══╝  
    ███████╗ ╚████╔╝ ███████╗██║ ╚████║   ██║   ███████╗   ██║   ███████╗
    ╚══════╝  ╚═══╝  ╚══════╝╚═╝  ╚═══╝   ╚═╝   ╚══════╝   ╚═╝   ╚══════╝
    
    Certificate Automation System - Deployment Script
    "
    
    check_prerequisites
    install_dependencies
    build_project
    deploy_firebase
    verify_deployment
    
    echo ""
    print_success "🎉 EventEye has been deployed successfully!"
    echo ""
    echo "Next steps:"
    echo "1. Configure Firebase Authentication providers in the console"
    echo "2. Set up SendGrid API key: firebase functions:config:set sendgrid.api_key=\"your_key\""
    echo "3. Set up Twilio (optional): firebase functions:config:set twilio.account_sid=\"sid\" twilio.auth_token=\"token\""
    echo "4. Test the application by creating an event and generating certificates"
    echo ""
}

# Parse command line arguments
case "${1:-deploy}" in
    "check")
        check_prerequisites
        ;;
    "install")
        install_dependencies
        ;;
    "build")
        build_project
        ;;
    "deploy")
        deploy
        ;;
    "verify")
        verify_deployment
        ;;
    *)
        echo "Usage: $0 [check|install|build|deploy|verify]"
        echo ""
        echo "Commands:"
        echo "  check   - Check prerequisites only"
        echo "  install - Install dependencies only"  
        echo "  build   - Build project only"
        echo "  deploy  - Full deployment (default)"
        echo "  verify  - Verify deployment only"
        exit 1
        ;;
esac