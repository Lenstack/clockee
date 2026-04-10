#!/bin/bash

# Clockee E2E Test Runner
# 
# Usage:
#   ./test-e2e.sh              # Run all tests
#   ./test-e2e.sh --ui         # Run in UI mode
#   ./test-e2e.sh --project=chromium  # Run on specific browser
#   ./test-e2e.sh -g "multi-tenant"   # Run specific test
#   ./test-e2e.sh --debug      # Debug mode

cd "$(dirname "$0")"

echo "🧪 Clockee E2E Test Runner"
echo "=========================="
echo ""

# Parse arguments
UI_MODE=""
PROJECT=""
GREP=""
DEBUG=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --ui)
      UI_MODE="--ui"
      shift
      ;;
    --project=*)
      PROJECT="--project=${1#*=}"
      shift
      ;;
    -g)
      GREP="-g $2"
      shift 2
      ;;
    --debug)
      DEBUG="--debug"
      shift
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

# Check if dev server is running
if ! curl -s http://localhost:5173 > /dev/null 2>&1; then
  echo "⚠️  Dev server not running. Starting it..."
  bun run dev &
  DEV_PID=$!
  trap "kill $DEV_PID 2>/dev/null" EXIT
  
  # Wait for dev server to be ready
  echo "⏳ Waiting for dev server..."
  for i in {1..30}; do
    if curl -s http://localhost:5173 > /dev/null 2>&1; then
      echo "✅ Dev server ready!"
      break
    fi
    sleep 1
  done
fi

echo ""
echo "🚀 Running Playwright tests..."
echo ""

# Run tests
bunx playwright test $UI_MODE $PROJECT $GREP $DEBUG

# Show test report
echo ""
echo "📊 Test Report"
echo "=============="
echo "Open HTML report: bunx playwright show-report"
echo ""

# Exit with same code as playwright
exit $?
