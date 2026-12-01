#!/usr/bin/env bash
# ============================================================
# 生成 Cloudflare Pages 发布产物
#
#   tools/pages-build.sh          # → dist/pages/
#
# Cloudflare Pages 项目配置（连接 GitHub 仓库后在控制台填）：
#   构建命令  bash tools/pages-build.sh
#   输出目录  dist/pages
#
# 公网只需要 index.html / favicon.svg / css / js；docs、tools 与
# 截图基线不进产物（dist/ 已在 .gitignore），避免内部工具对外可见。
# 与 tools/dist.sh 的区别：dist.sh 打离线 zip（含 docs），这里只出网页。
# ============================================================
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT" || exit 2

DIST="$ROOT/dist/pages"
rm -rf "$DIST"
mkdir -p "$DIST"

cp index.html favicon.svg "$DIST/"
cp -R css js "$DIST/"
cp tools/pages/_headers "$DIST/_headers"

# 自检：index.html 引用的本地资源缺一个，线上就是白屏
fail=0
while IFS= read -r ref; do
  if [ ! -f "$DIST/$ref" ]; then
    echo "  FAIL 缺少 index.html 引用的文件：$ref" >&2
    fail=1
  fi
done < <(grep -oE '(src|href)="[^"]+"' index.html \
         | sed -E 's/^[a-z]+="//; s/"$//' \
         | grep -Ev '^(https?:|data:|#)')
[ "$fail" = "0" ] || exit 1

echo "  ok  dist/pages/ 就绪：$(find "$DIST" -type f | wc -l | tr -d ' ') 个文件，$(du -sh "$DIST" | cut -f1)"
