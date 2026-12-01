#!/usr/bin/env bash
# ============================================================
# 生成离线分发包
#
#   tools/dist.sh v3.0        # → dist/forbidden-city-v3.0.zip
#   tools/dist.sh             # 版本号取最近的 git tag
#
# 发布方式是「压缩包 + 双击 index.html」，所以包里只放运行时与阅读文档。
# 仓库 394 MB，tools/ 里 136 MB 是截图基线，误打进去既浪费也暴露内部工具。
# 产物：zip + MANIFEST.txt + sha256，全部落在 dist/（已 gitignore）。
# ============================================================
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT" || exit 2

TAG="${1:-}"
[ -n "$TAG" ] || TAG="$(git describe --tags --abbrev=0 2>/dev/null || echo dev)"
NAME="forbidden-city-$TAG"
OUTDIR="$ROOT/dist"
mkdir -p "$OUTDIR"

STAGE="$(mktemp -d /tmp/palace-dist-XXXXXX)"
cleanup() { case "$STAGE" in /tmp/palace-dist-*) [ -d "$STAGE" ] && rm -rf "$STAGE" ;; esac; }
trap cleanup EXIT
PKG="$STAGE/$NAME"
mkdir -p "$PKG"

cp index.html favicon.svg README.md CHANGELOG.md "$PKG/"
cp -R css js docs "$PKG/"
cp tools/three-banner.txt "$PKG/THIRD-PARTY-NOTICES.txt"

# 清单：包里到底有什么，发给别人之前一眼能查
( cd "$PKG" && find . -type f | sed 's|^\./||' | sort ) > "$PKG/MANIFEST.txt"

ZIP="$OUTDIR/$NAME.zip"
rm -f "$ZIP" "$ZIP.sha256"
( cd "$STAGE" && zip -r -q "$ZIP" "$NAME" ) || { echo "zip 失败" >&2; exit 1; }
shasum -a 256 "$ZIP" | awk '{print $1}' > "$ZIP.sha256"

# 自检：不许把基线 PNG / 内部工具 / .git 打进去，index.html 必须在包根附近
python3 - "$ZIP" "$NAME" <<'PY'
import sys, zipfile, os
z = zipfile.ZipFile(sys.argv[1]); name = sys.argv[2]
names = [n for n in z.namelist() if not n.endswith('/')]
bad = [n for n in names if '/tools/' in n or n.startswith('tools/') or '.git' in n
       or n.endswith(('.png', '.log', '.tgz')) or n.startswith('.workbuddy')]
if bad:
    print('  FAIL 包里混入了不该有的文件:', bad[:10]); sys.exit(1)
if f'{name}/index.html' not in names:
    print('  FAIL 包里没有 index.html'); sys.exit(1)
js = [n for n in names if n.endswith('.js') and '/js/' in n]
if len(js) < 25:
    print(f'  FAIL js 文件只有 {len(js)} 个，疑似漏拷'); sys.exit(1)
size = os.path.getsize(sys.argv[1])
if size > 20 * 1024 * 1024:
    print(f'  FAIL 包体积 {size/1024/1024:.1f} MB，超过 20 MB 上限'); sys.exit(1)
print(f'  ok   包内 {len(names)} 个文件（js {len(js)} 个），{size/1024/1024:.2f} MB，无 tools/ 与基线 PNG')
PY

printf '分发包：%s\n' "${ZIP#$ROOT/}"
printf 'SHA256：%s\n' "$(cat "$ZIP.sha256")"
printf '清单：%s\n' "dist/$NAME.zip（包内 MANIFEST.txt）"
