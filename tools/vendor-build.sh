#!/usr/bin/env bash
# ============================================================
# Three.js vendor：离线校验与可复现重建
#
#   tools/vendor-build.sh --check                      # 离线，不联网，verify.sh 会调用
#   tools/vendor-build.sh --build                     # dry-run：重建到临时目录并比对，不改仓库
#   tools/vendor-build.sh --build 0.188.0             # 指定版本 dry-run
#   tools/vendor-build.sh --build 0.188.0 --apply     # 真正替换产物并更新 vendor.json
#
# 背景：three.js 自 r160 起不再发布 UMD 单文件，而项目必须 file:// 双击直开，
# 不能用 <script type="module">。于是把官方 ESM 离线打成 IIFE 挂全局 THREE。
# 这是维护者动作，不是运行时构建链；使用者仍然不需要 Node。
#
# 三条硬约束（AGENTS.md 第二节）：--global-name=THREE、--format=iife、MIT 许可证头。
# --banner:js 用 tools/three-banner.txt，避免曾发生过的 --legal-comments=none 丢版权头。
# ============================================================
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT" || exit 2
CFG="$SCRIPT_DIR/vendor.json"

die() { echo "错误：$*" >&2; exit 1; }
cfg() { node -e 'const c=require(process.argv[1]); const v=process.argv[2].split(".").reduce((o,k)=>o&&o[k],c); process.stdout.write(v==null?"":String(v))' "$CFG" "$1"; }

MODE="--check"
VERSION=""
APPLY=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --check) MODE=check; shift ;;
    --build)
      MODE=build; shift
      if [ "${1:-}" != "" ] && [ "${1#-}" = "$1" ]; then VERSION="$1"; shift; fi ;;
    --apply) APPLY=1; shift ;;
    -h|--help) sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "未知参数：$1" ;;
  esac
done

[ -f "$CFG" ] || die "缺 $CFG"

# ---------- 离线校验 ----------
check_vendor() {
  local target="$1" expect_rev="$2" expect_sha="$3" expect_bytes="$4"
  node --check "$target" >/dev/null 2>&1 || return 1
  node - "$target" "$CFG" "$expect_rev" "$expect_sha" "$expect_bytes" <<'NODE'
const fs = require('fs');
const crypto = require('crypto');
const [target, cfgPath, expectRev, expectSha, expectBytes] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const buf = fs.readFileSync(target);
const src = buf.toString('utf8');
const banner = fs.readFileSync(cfg.banner, 'utf8');
let fails = 0;
const ok = (m) => console.log('  ok   ' + m);
const bad = (m) => { console.error('  FAIL ' + m); fails++; };

if (!src.startsWith(banner)) bad('文件头与 ' + cfg.banner + ' 不一致，许可证头可能被改过或丢失');
else ok('MIT 许可证头逐字一致');
if (!/The MIT License/.test(src.slice(0, 4000)) || !/Copyright/.test(src.slice(0, 4000)))
  bad('文件头缺 MIT / Copyright 声明');
else ok('MIT / Copyright 声明齐全');

const m = src.match(/revision:\s*["'](\d+)["']/);
if (!m) bad('找不到 revision 字符串');
else if (Number(m[1]) !== Number(expectRev)) bad(`REVISION=${m[1]}，期望 ${expectRev}`);
else ok(`REVISION = ${expectRev}`);

if (!/var\s+THREE\s*=|THREE\s*=\s*\(\s*\(\s*\)\s*=>/.test(src.slice(0, 20000)))
  bad('没找到全局 THREE 赋值，可能不是 --format=iife --global-name=THREE');
else ok('全局 THREE（IIFE）');

const sha = crypto.createHash('sha256').update(buf).digest('hex');
if (expectSha && sha !== expectSha) bad(`sha256=${sha}，vendor.json 记录 ${expectSha}（文件被手改过？）`);
else ok('sha256 = ' + sha.slice(0, 16) + '…');
if (expectBytes && buf.length !== Number(expectBytes)) bad(`字节数 ${buf.length}，期望 ${expectBytes}`);
else ok('字节数 = ' + buf.length);

process.exit(fails ? 1 : 0);
NODE
}

if [ "$MODE" = "check" ]; then
  echo "vendor 完整性（离线）"
  OUT="$(cfg output)"
  [ -f "$OUT" ] || die "缺 $OUT"
  check_vendor "$OUT" "$(cfg revision)" "$(cfg sha256)" "$(cfg bytes)"
  echo "vendor 完整性：全部通过（three@$(cfg version) / r$(cfg revision)）"
  exit 0
fi

# ---------- 重建（dry-run 默认） ----------
VERSION="${VERSION:-$(cfg version)}"
ESB="$(cfg esbuildVersion)"
BANNER_FILE="$(cfg banner)"
[ -f "$BANNER_FILE" ] || die "缺 $BANNER_FILE，不能在没有许可证头的情况下重建"
command -v npm >/dev/null 2>&1 || die "缺 npm；重建需要联网取 three@$VERSION 并用 esbuild 打包"
command -v npx >/dev/null 2>&1 || die "缺 npx"

TMP="$(mktemp -d /tmp/palace-vendor-XXXXXX)"
cleanup() { case "$TMP" in /tmp/palace-vendor-*) [ -d "$TMP" ] && rm -rf "$TMP" ;; esac; }
trap cleanup EXIT

echo "重建 three@$VERSION（dry-run=$([ "$APPLY" = 1 ] && echo no || echo yes)）"
echo "  1/5 npm pack"
( cd "$TMP" && npm pack "three@$VERSION" --silent >/dev/null ) || die "npm pack 失败（需要网络，或版本号不存在）"
TGZ="$(ls "$TMP"/three-*.tgz | head -1)"
[ -f "$TGZ" ] || die "npm pack 没产出 tgz"
( cd "$TMP" && tar xzf "$(basename "$TGZ")" )
[ -f "$TMP/package/build/three.module.js" ] || die "包里没有 build/three.module.js（three 的目录结构变了？）"

# 版本升级时，官方 LICENSE 可能变（年份 / 版权行）。不静默沿用旧 banner。
if [ "$VERSION" != "$(cfg version)" ]; then
  echo "  ⚠ 版本从 $(cfg version) 升到 $VERSION：请人工核对 package/LICENSE 与 $BANNER_FILE"
  [ -f "$TMP/package/LICENSE" ] && echo "    官方 LICENSE：$TMP/package/LICENSE（$(wc -c < "$TMP/package/LICENSE" | tr -d ' ') 字节）"
  echo "    更新 $BANNER_FILE 后再加 --apply；dry-run 仍会用现有 banner 试打包。"
fi

echo "  2/5 esbuild@$ESB → IIFE (global THREE)"
BANNER="$(cat "$BANNER_FILE")"
npx --yes "esbuild@$ESB" "$TMP/package/build/three.module.js" \
  --bundle --format=iife --global-name=THREE --minify --target=es2019 \
  --banner:js="$BANNER" --outfile="$TMP/three.min.js" >/dev/null 2>&1 \
  || die "esbuild 打包失败"

echo "  3/5 校验产物"
NEW_REV="$(echo "$VERSION" | cut -d. -f2)"
check_vendor "$TMP/three.min.js" "$NEW_REV" "" ""

echo "  4/5 与现有产物比对（去掉 banner 后的正文）"
node - "$(cfg output)" "$TMP/three.min.js" "$BANNER_FILE" <<'NODE'
const fs = require('fs');
const [oldP, newP, bannerP] = process.argv.slice(2);
const banner = fs.readFileSync(bannerP, 'utf8');
const strip = (p) => { const s = fs.readFileSync(p, 'utf8'); return s.startsWith(banner) ? s.slice(banner.length) : s; };
const a = strip(oldP), b = strip(newP);
console.log(a === b ? '  正文逐字节一致：vendor 可复现，是官方源码的纯打包产物'
                    : `  正文不同（旧 ${a.length} / 新 ${b.length} 字符）：检查 esbuild 版本与 three 版本，不要盲目覆盖`);
NODE

echo "  5/5 结论"
if [ "$APPLY" = "1" ]; then
  cp "$TMP/three.min.js" "$(cfg output)"
  SHA="$(shasum -a 256 "$(cfg output)" | awk '{print $1}')"
  BYTES="$(wc -c < "$(cfg output)" | tr -d ' ')"
  node - "$CFG" "$VERSION" "$NEW_REV" "$SHA" "$BYTES" <<'NODE'
const fs = require('fs');
const [p, version, rev, sha, bytes] = process.argv.slice(2);
const c = JSON.parse(fs.readFileSync(p, 'utf8'));
c.version = version; c.revision = Number(rev); c.sha256 = sha; c.bytes = Number(bytes);
c.verifiedAt = new Date().toISOString().slice(0, 10);
fs.writeFileSync(p, JSON.stringify(c, null, 2) + '\n');
NODE
  echo "  已替换 $(cfg output)，vendor.json 已更新"
  echo "  必做：十机位截图回归 + 重测 LEGACY_RNG_LEAD（docs/dev-tooling.md 第八节）+ 更新 CHANGELOG"
else
  echo "  dry-run：没有改动任何仓库文件。确认无误后加 --apply。"
fi
