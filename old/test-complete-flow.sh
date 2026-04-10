#!/bin/bash
# Test Complete User Flow
# Runs the complete user journey E2E tests

set -e

echo "======================================"
echo "Clockee Complete User Flow E2E Tests"
echo "======================================"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if dev server is running
if ! curl -s http://localhost:5174 > /dev/null 2>&1; then
    echo -e "${YELLOW}Starting dev server...${NC}"
    npm run dev > /dev/null 2>&1 &
    DEV_PID=$!
    sleep 3
    
    # Wait for server to be ready
    for i in {1..10}; do
        if curl -s http://localhost:5174 > /dev/null 2>&1; then
            echo -e "${GREEN}Dev server started successfully${NC}"
            break
        fi
        echo "Waiting for dev server... ($i/10)"
        sleep 2
    done
fi

echo ""
echo -e "${YELLOW}Starting E2E tests...${NC}"
echo ""

# Run the complete flow tests
if [ "$1" == "--debug" ]; then
    npm run test:e2e:debug -- e2e/tests/complete-user-flow.spec.ts
elif [ "$1" == "--ui" ]; then
    npm run test:e2e:ui -- e2e/tests/complete-user-flow.spec.ts
elif [ "$1" == "--headed" ]; then
    npm run test:e2e:headed -- e2e/tests/complete-user-flow.spec.ts
else
    # Headless mode (default)
    npm run test:e2e -- e2e/tests/complete-user-flow.spec.ts
fi

# Check exit code
if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✓ All tests passed!${NC}"
    echo ""
else
    echo ""
    echo -e "${RED}✗ Some tests failed${NC}"
    echo ""
    exit 1
fi

# Cleanup: Kill dev server if we started it
if [ ! -z "$DEV_PID" ]; then
    echo -e "${YELLOW}Stopping dev server...${NC}"
    kill $DEV_PID 2>/dev/null || true
fi

# Option to show report
if [ -f "playwright-report/index.html" ]; then
    echo "Test report generated at: playwright-report/index.html"
    echo "Run 'npm run test:e2e:report' to view"
fi
