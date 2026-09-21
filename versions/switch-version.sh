#!/bin/bash
# ============================================
# 2ndHand — Version Switcher
# ============================================
# Usage:
#   ./versions/switch-version.sh v1    # Restore Version 1
#   ./versions/switch-version.sh v2    # Restore Version 2
# ============================================

set -e

VERSION="$1"
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSIONS_DIR="$PROJECT_ROOT/versions"
TARGET_DIR="$VERSIONS_DIR/$VERSION"

if [ -z "$VERSION" ]; then
  echo "❌ Error: Please specify a version (e.g., v1, v2)"
  echo "Usage: ./versions/switch-version.sh <version>"
  echo ""
  echo "Available versions:"
  ls -d "$VERSIONS_DIR"/v*/ 2>/dev/null | xargs -I{} basename {} || echo "  No versions found."
  exit 1
fi

if [ ! -d "$TARGET_DIR" ]; then
  echo "❌ Error: Version '$VERSION' not found at $TARGET_DIR"
  echo ""
  echo "Available versions:"
  ls -d "$VERSIONS_DIR"/v*/ 2>/dev/null | xargs -I{} basename {} || echo "  No versions found."
  exit 1
fi

echo "🔄 Switching to $VERSION..."
echo "   Source: $TARGET_DIR"
echo "   Target: $PROJECT_ROOT"
echo ""

# Confirm before proceeding
read -p "⚠️  This will OVERWRITE current source files. Continue? (y/N): " confirm
if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
  echo "❌ Cancelled."
  exit 0
fi

# Sync version files back to project root (excluding versions dir, node_modules, .next, etc.)
rsync -av --delete \
  --exclude='node_modules' \
  --exclude='.next' \
  --exclude='out' \
  --exclude='.git' \
  --exclude='venv' \
  --exclude='versions' \
  --exclude='tsconfig.tsbuildinfo' \
  --exclude='android' \
  --exclude='.env' \
  "$TARGET_DIR/" "$PROJECT_ROOT/"

echo ""
echo "✅ Successfully switched to $VERSION!"
echo ""
echo "📋 Next steps:"
echo "   1. Run 'npm install' to sync dependencies"
echo "   2. Run 'npx prisma generate' to regenerate Prisma client"
echo "   3. Run 'npm run dev' to start the dev server"
