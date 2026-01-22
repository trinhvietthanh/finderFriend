#!/bin/bash
# ============================================================
# Script: deploy_to_s3.sh
# Description: Deploy Airflow source code to AWS S3 bucket
# Usage: ./deploy_to_s3.sh [options]
# ============================================================

set -e

# ==================== Configuration ====================
# S3 bucket name (can be overridden via environment variable)
S3_BUCKET="${S3_BUCKET:-your-airflow-bucket}"
S3_PREFIX="${S3_PREFIX:-airflow}"

# AWS Profile (optional, ignored if credentials are provided directly)
AWS_PROFILE_NAME="${AWS_PROFILE:-default}"

# AWS Credentials (for direct authentication)
INPUT_ACCESS_KEY="${AWS_ACCESS_KEY_ID:-}"
INPUT_SECRET_KEY="${AWS_SECRET_ACCESS_KEY:-}"
INPUT_SESSION_TOKEN="${AWS_SESSION_TOKEN:-}"

# Source directories
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
DAGS_DIR="${PROJECT_DIR}/dags"
PLUGINS_DIR="${PROJECT_DIR}/plugins"
INCLUDE_DIR="${PROJECT_DIR}/include"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# ==================== Functions ====================

print_banner() {
    echo -e "${BLUE}"
    echo "╔════════════════════════════════════════════════════════════╗"
    echo "║         Airflow S3 Deployment Script                       ║"
    echo "╚════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

check_aws_cli() {
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI is not installed. Please install it first."
        echo "  Installation: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html"
        exit 1
    fi
    log_info "AWS CLI found: $(aws --version)"
}

setup_aws_credentials() {
    # Check if direct credentials are provided
    if [ -n "$INPUT_ACCESS_KEY" ] && [ -n "$INPUT_SECRET_KEY" ]; then
        log_info "Using provided AWS credentials"
        export AWS_ACCESS_KEY_ID="$INPUT_ACCESS_KEY"
        export AWS_SECRET_ACCESS_KEY="$INPUT_SECRET_KEY"
        
        if [ -n "$INPUT_SESSION_TOKEN" ]; then
            log_info "Using session token for temporary credentials"
            export AWS_SESSION_TOKEN="$INPUT_SESSION_TOKEN"
        fi
        
        # When using direct credentials, don't use profile
        USE_PROFILE=false
    else
        log_info "Using AWS profile: $AWS_PROFILE_NAME"
        USE_PROFILE=true
    fi
}

check_aws_credentials() {
    log_info "Checking AWS credentials..."
    
    local sts_cmd="aws sts get-caller-identity"
    if [ "$USE_PROFILE" = true ]; then
        sts_cmd="$sts_cmd --profile $AWS_PROFILE_NAME"
    fi
    
    if ! $sts_cmd &> /dev/null; then
        log_error "AWS credentials not configured or invalid."
        echo ""
        echo "  Options to fix:"
        echo "  1. Provide credentials via command line:"
        echo "     $0 -k <ACCESS_KEY> -x <SECRET_KEY> [-t <SESSION_TOKEN>] -b <BUCKET>"
        echo ""
        echo "  2. Set environment variables:"
        echo "     export AWS_ACCESS_KEY_ID='your-access-key'"
        echo "     export AWS_SECRET_ACCESS_KEY='your-secret-key'"
        echo "     export AWS_SESSION_TOKEN='your-session-token'  # optional"
        echo ""
        echo "  3. Configure AWS profile:"
        echo "     aws configure --profile $AWS_PROFILE_NAME"
        exit 1
    fi
    log_info "AWS credentials valid ✓"
    
    # Show current identity
    local identity=$($sts_cmd 2>/dev/null)
    if [ -n "$identity" ]; then
        local account=$(echo "$identity" | grep -o '"Account": "[^"]*"' | cut -d'"' -f4)
        local arn=$(echo "$identity" | grep -o '"Arn": "[^"]*"' | cut -d'"' -f4)
        log_info "AWS Account: $account"
        log_info "Identity: $arn"
    fi
}

check_bucket_exists() {
    log_info "Checking if S3 bucket exists: $S3_BUCKET"
    
    local cmd="aws s3api head-bucket --bucket $S3_BUCKET"
    if [ "$USE_PROFILE" = true ]; then
        cmd="$cmd --profile $AWS_PROFILE_NAME"
    fi
    
    if ! $cmd 2>/dev/null; then
        log_error "Bucket '$S3_BUCKET' does not exist or you don't have access."
        exit 1
    fi
    log_info "Bucket exists and accessible ✓"
}

sync_directory() {
    local source_dir=$1
    local s3_path=$2
    local dir_name=$(basename "$source_dir")

    if [ -d "$source_dir" ]; then
        # Check if directory has any files
        if [ -z "$(ls -A "$source_dir" 2>/dev/null)" ]; then
            log_warn "Directory '$dir_name' is empty, skipping..."
            return
        fi
        
        log_info "Syncing $dir_name to s3://$S3_BUCKET/$s3_path/"
        
        local profile_opt=""
        if [ "$USE_PROFILE" = true ]; then
            profile_opt="--profile $AWS_PROFILE_NAME"
        fi
        
        aws s3 sync "$source_dir" "s3://$S3_BUCKET/$s3_path/" \
            $profile_opt \
            --delete \
            --exclude "*.pyc" \
            --exclude "__pycache__/*" \
            --exclude ".git/*" \
            --exclude "*.egg-info/*" \
            --exclude ".env" \
            --exclude ".env.*" \
            --exclude "*.secret"
        log_info "$dir_name synced successfully ✓"
    else
        log_warn "Directory '$source_dir' not found, skipping..."
    fi
}

upload_file() {
    local source_file=$1
    local s3_path=$2

    if [ -f "$source_file" ]; then
        log_info "Uploading $(basename "$source_file") to s3://$S3_BUCKET/$s3_path"
        
        local profile_opt=""
        if [ "$USE_PROFILE" = true ]; then
            profile_opt="--profile $AWS_PROFILE_NAME"
        fi
        
        aws s3 cp "$source_file" "s3://$S3_BUCKET/$s3_path" $profile_opt
        log_info "$(basename "$source_file") uploaded successfully ✓"
    else
        log_warn "File '$source_file' not found, skipping..."
    fi
}

show_help() {
    echo "Usage: $0 [options]"
    echo ""
    echo "Options:"
    echo "  -b, --bucket BUCKET        S3 bucket name (default: \$S3_BUCKET)"
    echo "  -p, --prefix PREFIX        S3 prefix/folder (default: \$S3_PREFIX or 'airflow')"
    echo "  -r, --profile PROFILE      AWS profile name (default: \$AWS_PROFILE or 'default')"
    echo "  -k, --access-key KEY       AWS Access Key ID"
    echo "  -x, --secret-key KEY       AWS Secret Access Key"
    echo "  -t, --session-token TOKEN  AWS Session Token (for temporary credentials)"
    echo "  -d, --dags-only            Only sync DAGs folder"
    echo "  -n, --dry-run              Show what would be uploaded without actually uploading"
    echo "  -h, --help                 Show this help message"
    echo ""
    echo "Environment Variables:"
    echo "  S3_BUCKET             - S3 bucket name"
    echo "  S3_PREFIX             - S3 prefix/folder"
    echo "  AWS_PROFILE           - AWS profile name"
    echo "  AWS_ACCESS_KEY_ID     - AWS access key"
    echo "  AWS_SECRET_ACCESS_KEY - AWS secret key"
    echo "  AWS_SESSION_TOKEN     - AWS session token (optional, for temporary credentials)"
    echo ""
    echo "Examples:"
    echo "  # Using AWS profile"
    echo "  $0 -r my-profile -b my-airflow-bucket"
    echo ""
    echo "  # Using direct credentials"
    echo "  $0 -k AKIAXXXXXXXX -x 'secret-key' -b my-bucket"
    echo ""
    echo "  # Using temporary credentials with session token"
    echo "  $0 -k ASIAXXXXXXXX -x 'secret-key' -t 'session-token' -b my-bucket"
    echo ""
    echo "  # Using environment variables"
    echo "  export AWS_ACCESS_KEY_ID='AKIAXXXXXXXX'"
    echo "  export AWS_SECRET_ACCESS_KEY='your-secret-key'"
    echo "  export AWS_SESSION_TOKEN='your-session-token'  # optional"
    echo "  $0 -b my-bucket"
    echo ""
    echo "  # DAGs only deployment"
    echo "  $0 -k AKIAXXXX -x 'secret' -b my-bucket --dags-only"
    echo ""
    echo "  # Dry run (preview without uploading)"
    echo "  $0 -b my-bucket --dry-run"
}

# ==================== Parse Arguments ====================

DAGS_ONLY=false
DRY_RUN=false
USE_PROFILE=true

while [[ $# -gt 0 ]]; do
    case $1 in
        -b|--bucket)
            S3_BUCKET="$2"
            shift 2
            ;;
        -p|--prefix)
            S3_PREFIX="$2"
            shift 2
            ;;
        -r|--profile)
            AWS_PROFILE_NAME="$2"
            shift 2
            ;;
        -k|--access-key)
            INPUT_ACCESS_KEY="$2"
            shift 2
            ;;
        -x|--secret-key)
            INPUT_SECRET_KEY="$2"
            shift 2
            ;;
        -t|--session-token)
            INPUT_SESSION_TOKEN="$2"
            shift 2
            ;;
        -d|--dags-only)
            DAGS_ONLY=true
            shift
            ;;
        -n|--dry-run)
            DRY_RUN=true
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        *)
            log_error "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

# ==================== Main Execution ====================

print_banner

# Validate S3 bucket is not placeholder
if [ "$S3_BUCKET" = "your-airflow-bucket" ]; then
    log_error "S3_BUCKET is still set to the default placeholder 'your-airflow-bucket'"
    log_error "Please set S3_BUCKET environment variable or use -b/--bucket option"
    exit 1
fi

echo -e "${BLUE}Configuration:${NC}"
echo "  S3 Bucket:    $S3_BUCKET"
echo "  S3 Prefix:    $S3_PREFIX"
if [ -n "$INPUT_ACCESS_KEY" ] && [ -n "$INPUT_SECRET_KEY" ]; then
    echo "  Auth Method:  Direct credentials"
    echo "  Access Key:   ${INPUT_ACCESS_KEY:0:8}********"
    if [ -n "$INPUT_SESSION_TOKEN" ]; then
        echo "  Session Token: Provided"
    fi
else
    echo "  Auth Method:  AWS Profile"
    echo "  AWS Profile:  $AWS_PROFILE_NAME"
fi
echo "  Project Dir:  $PROJECT_DIR"
echo "  DAGs Only:    $DAGS_ONLY"
echo "  Dry Run:      $DRY_RUN"
echo ""

if [ "$DRY_RUN" = true ]; then
    log_warn "DRY RUN MODE - No files will be uploaded"
    echo ""
    echo "Files that would be synced:"
    echo "  DAGs:        $DAGS_DIR -> s3://$S3_BUCKET/$S3_PREFIX/dags/"
    if [ "$DAGS_ONLY" = false ]; then
        echo "  Plugins:     $PLUGINS_DIR -> s3://$S3_BUCKET/$S3_PREFIX/plugins/"
        echo "  Include:     $INCLUDE_DIR -> s3://$S3_BUCKET/$S3_PREFIX/include/"
        echo "  requirements.txt -> s3://$S3_BUCKET/$S3_PREFIX/requirements.txt"
    fi
    exit 0
fi

# Pre-flight checks
check_aws_cli
setup_aws_credentials
check_aws_credentials
check_bucket_exists

echo ""
log_info "Starting deployment..."
echo ""

# Sync DAGs
sync_directory "$DAGS_DIR" "$S3_PREFIX/dags"

if [ "$DAGS_ONLY" = false ]; then
    # Sync Plugins
    sync_directory "$PLUGINS_DIR" "$S3_PREFIX/plugins"
    
    # Sync Include
    sync_directory "$INCLUDE_DIR" "$S3_PREFIX/include"
    
    # Upload requirements.txt
    upload_file "$PROJECT_DIR/requirements.txt" "$S3_PREFIX/requirements.txt"
    
    # Upload airflow_settings.yaml if exists
    upload_file "$PROJECT_DIR/airflow_settings.yaml" "$S3_PREFIX/airflow_settings.yaml"
fi

echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         Deployment completed successfully! ✓              ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo "Deployed to: s3://$S3_BUCKET/$S3_PREFIX/"

