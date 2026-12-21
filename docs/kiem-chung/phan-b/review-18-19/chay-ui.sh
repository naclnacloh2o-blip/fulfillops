#!/usr/bin/env bash
# Tạo một nơi chạy riêng để không thêm file test vào repo.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
test -f frontend/src/features/orders/OrdersPage.tsx
test -d node_modules/tsx
tmp="$(mktemp -d)"
mkdir "$tmp/test"
ln -s "$PWD/node_modules" "$tmp/node_modules"
ln -s "$PWD/frontend/src" "$tmp/src"
cp frontend/package.json "$tmp/package.json"
cp "$here/filter-race.test.tsx" "$tmp/test/filter-race.test.tsx"
echo "Kiểm tra bộ lọc tại $(git rev-parse HEAD)"
cd "$tmp"
node --import tsx --test test/filter-race.test.tsx
