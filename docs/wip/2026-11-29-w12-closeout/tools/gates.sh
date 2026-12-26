#!/usr/bin/env bash
cd /work/orrery/worktrees/0.9.5
npm run test:coverage; c=$?
echo "COVERAGE_EXIT=$c"
npm run build; b=$?
echo "BUILD_EXIT=$b"
exit $(( c || b ))
