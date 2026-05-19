#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# AURA CLI — Universal Installer
# Usage:  curl -fsSL https://raw.githubusercontent.com/mjthedeveloper-07/aura-orchestrator-cli/main/install.sh | sh
#         npm install -g aura-orchestrator-cli
# ═══════════════════════════════════════════════════════════════════════════
# This script detects your OS/platform and installs AURA CLI via npm.
# It requires Node.js >= 18 and npm.
# ═══════════════════════════════════════════════════════════════════════════

set -euo pipefail

# ─── Configuration ────────────────────────────────────────────────────────

PACKAGE_NAME="aura-orchestrator-cli"
BINARY_NAME="aura"
MIN_NODE_MAJOR=18

# ─── Colors (safe for non-interactive) ────────────────────────────────────

if [ -t 1 ]; then
  CYAN='\033[0;36m'
  GREEN='\033[0;32m'
  YELLOW='\033[1;33m'
  MAGENTA='\033[0;35m'
  RED='\033[0;31m'
  BOLD='\033[1m'
  NC='\033[0m' # No Color
else
  CYAN=''; GREEN=''; YELLOW=''; MAGENTA=''; RED=''; BOLD=''; NC=''
fi

# ─── Helpers ──────────────────────────────────────────────────────────────

info()  { echo -e "  ${CYAN}▸${NC} $1"; }
ok()    { echo -e "  ${GREEN}✓${NC} $1"; }
warn()  { echo -e "  ${YELLOW}⚠${NC} $1"; }
fail()  { echo -e "  ${RED}✗${NC} $1"; }

# ─── Banner ───────────────────────────────────────────────────────────────

echo ""
echo -e "${CYAN}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║${NC}         ${MAGENTA}AURA CLI${NC} — Universal Installer            ${CYAN}║${NC}"
echo -e "${CYAN}║${NC}  Agent Management • Skill Registry • Task Engine     ${CYAN}║${NC}"
echo -e "${CYAN}╚══════════════════════════════════════════════════════════╝${NC}"
echo ""

# ─── Platform Detection ───────────────────────────────────────────────────

OS="$(uname -s)"
ARCH="$(uname -m)"

case "$OS" in
  Linux)   PLATFORM="linux" ;;
  Darwin)  PLATFORM="darwin" ;;
  MINGW*|MSYS*|CYGWIN*) PLATFORM="win32" ;;
  *)
    warn "Unsupported OS: $OS — trying npm anyway..."
    PLATFORM="unknown"
    ;;
esac

info "Platform: ${BOLD}$OS${NC} (${BOLD}$ARCH${NC})"
echo ""

# ─── Check for Node.js ────────────────────────────────────────────────────

if ! command -v node &> /dev/null; then
  fail "Node.js is not installed."
  echo "  AURA requires Node.js >= ${MIN_NODE_MAJOR}."
  echo "  Install it from: https://nodejs.org/"
  echo "  Or use your package manager:"
  echo "    macOS: brew install node"
  echo "    Ubuntu/Debian: sudo apt install nodejs"
  echo "    Windows: https://nodejs.org/"
  echo ""
  exit 1
fi

NODE_VERSION=$(node -v | sed 's/v//' | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt "$MIN_NODE_MAJOR" ]; then
  fail "Node.js v$(node -v | sed 's/v//') detected (need >= ${MIN_NODE_MAJOR})."
  echo "  Please upgrade: https://nodejs.org/"
  echo ""
  exit 1
fi

info "Node.js: ${BOLD}$(node -v)${NC}"

# Check for npm
if ! command -v npm &> /dev/null; then
  fail "npm is not installed."
  echo "  Node.js is installed but npm is missing."
  echo "  Try reinstalling Node.js from: https://nodejs.org/"
  echo ""
  exit 1
fi

info "npm: ${BOLD}$(npm -v)${NC}"
echo ""

# ─── Check if already installed ─────────────────────────────────────────

if command -v "$BINARY_NAME" &> /dev/null; then
  CURRENT_VERSION=$("$BINARY_NAME" --version 2>/dev/null || echo "unknown")
  info "AURA CLI already installed (${BOLD}${CURRENT_VERSION}${NC})"
  echo ""
  echo -e "  ${YELLOW}To reinstall or update:${NC}"
  echo "    npm install -g ${PACKAGE_NAME}"
  echo ""
  echo -e "  ${YELLOW}Or skip if already up to date:${NC}"
  echo "    aura --version"
  echo ""
  # Don't exit — let the user decide via the prompt below
fi

# ─── Install via npm ─────────────────────────────────────────────────────

info "Installing ${MAGENTA}${PACKAGE_NAME}${NC}..."
echo ""

INSTALL_OUTPUT=$(npm install -g "${PACKAGE_NAME}" 2>&1) || {
  EXIT_CODE=$?
  echo ""
  warn "npm install failed (exit code ${EXIT_CODE})."
  echo ""
  echo -e "  ${CYAN}Possible issues:${NC}"
  echo "    • No internet connection"
  echo "    • npm registry unreachable"
  echo "    • Permission issues (try: sudo npm install -g ${PACKAGE_NAME})"
  echo ""
  echo -e "  ${CYAN}Manual install:${NC}"
  echo "    npm install -g ${PACKAGE_NAME}"
  echo ""
  exit $EXIT_CODE
}

echo ""
ok "AURA CLI installed successfully!"
echo ""

# ─── Verify Installation ──────────────────────────────────────────────────

if command -v "$BINARY_NAME" &> /dev/null; then
  INSTALLED_VERSION=$("$BINARY_NAME" --version 2>/dev/null || echo "latest")
  ok "Binary located at: ${BOLD}$(which "$BINARY_NAME")${NC} (${BOLD}v${INSTALLED_VERSION}${NC})"
else
  warn "Binary '${BINARY_NAME}' not found in PATH after install."
  echo "  Try adding $(npm root -g)/../bin to your PATH."
  echo "  Or run: npm install -g ${PACKAGE_NAME}"
fi

echo ""

# ─── Quick Start Guide ────────────────────────────────────────────────────

echo -e "  ${CYAN}╔════════════════════════════════════════════════════╗${NC}"
echo -e "  ${CYAN}║${NC}            ${BOLD}QUICK START${NC}                     ${CYAN}║${NC}"
echo -e "  ${CYAN}╚════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "    ${MAGENTA}$ aura status${NC}         ${YELLOW}Show system status${NC}"
echo -e "    ${MAGENTA}$ aura agent add alice --role coder${NC}  ${YELLOW}Add an agent${NC}"
echo -e "    ${MAGENTA}$ aura skill add smithery/web-scraper${NC} ${YELLOW}Add a skill${NC}"
echo -e "    ${MAGENTA}$ aura todo add \"urgent: fix login bug\"${NC}  ${YELLOW}Add a task${NC}"
echo -e "    ${MAGENTA}$ aura run \"build a landing page\"${NC}   ${YELLOW}Analyze & dispatch${NC}"
echo -e "    ${MAGENTA}$ aura todo suggest${NC}     ${YELLOW}Get suggestions${NC}"
echo -e "    ${MAGENTA}$ aura${NC}                 ${YELLOW}Show full help${NC}"
echo ""
echo -e "  ${CYAN}📖${NC} ${YELLOW}Full documentation:${NC} ${MAGENTA}https://github.com/mjthedeveloper-07/aura-orchestrator-cli${NC}"
echo ""
