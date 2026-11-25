#!/usr/bin/env bash
# ============================================================
# 发版：验证 → 人工检查关卡 → 打分发包 → 打 tag
#
#   tools/release.sh v3.0                       # 交互确认人工项后打 tag
#   tools/release.sh v3.0 --visual             # 追加十机位截图回归
#   tools/release.sh v3.0 --confirm-manual     # 维护者显式声明人工项按人工检查处理
#   tools/release.sh v3.0 --dry-run            # 全流程走一遍但不打 tag
#
# 设计要点：自动化能验的和必须人做的分开。A1 / A5 / file:// 直开
# 不会被脚本自动通过，而是显式列出、要求确认，并在 tag message 里如实记录。
# 只打本地 annotated tag，不 push、不发布——对外动作由维护者决定。
# ============================================================
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT" || exit 2

die() { echo "错误：$*" >&2; exit 1; }
TAG=""; VISUAL=0; CONFIRM=0; DRYRUN=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --visual) VISUAL=1; shift ;;
    --confirm-manual) CONFIRM=1; shift ;;
    --dry-run) DRYRUN=1; shift ;;
    -h|--help) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    v*) [ -n "${TAG}" ] && die "版本号重复：${TAG} / $1"; TAG="$1"; shift ;;
    *) die "未知参数：$1" ;;
  esac
done
[ -n "${TAG}" ] || die "缺版本号，例：tools/release.sh v3.0"

git rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "不在 git 仓库里"
git rev-parse -q --verify "refs/tags/${TAG}" >/dev/null 2>&1 && die "tag ${TAG} 已存在"
DIRTY="$(git status --porcelain)"
[ -n "$DIRTY" ] && die "工作区有未提交改动，先提交再发版：\n$DIRTY"
[ -f docs/release-checklist.md ] || die "缺人工验收清单 docs/release-checklist.md"

echo "发版 ${TAG} · 1/4 自动验证"
if [ "${VISUAL}" = "1" ]; then
  VERIFY_NOTE="tools/verify.sh --visual（静态 + 运行时探针 + 十机位截图回归）"
  tools/verify.sh --visual --verbose
else
  VERIFY_NOTE="tools/verify.sh --browser（静态 + 运行时探针）"
  tools/verify.sh --browser --verbose
fi

echo
echo "发版 ${TAG} · 2/4 人工验收（脚本不会替你通过）"
echo "  清单：docs/release-checklist.md"
echo "  A1   真人可用性测试      —— 需一个没用过的人，5 分钟内独立完成一组清单"
echo "  A5   前台窗口帧率复核    —— WINDOWED=1 VIEWS=capital node tools/fps-bench.js"
echo "  file:// 直开抽查         —— 双击 index.html，无错误浮层、canvas 正常"
if [ "$CONFIRM" = "1" ]; then
  MANUAL_NOTE="维护者以 --confirm-manual 声明：A1 / A5 / file:// 直开按人工检查处理，未由自动化闭环"
  echo "  已按维护者声明记录：${MANUAL_NOTE}"
else
  printf '  以上人工项是否已按清单确认？(输入 y 继续，其它键取消) '
  read -r ans
  [ "$ans" = "y" ] || die "已取消，未打 tag"
  MANUAL_NOTE="维护者交互确认：A1 / A5 / file:// 直开按人工检查处理，未由自动化闭环"
fi

echo
echo "发版 ${TAG} · 3/4 生成分发包"
tools/dist.sh "${TAG}"

echo
echo "发版 ${TAG} · 4/4 打 tag"
if [ "$DRYRUN" = "1" ]; then
  echo "  dry-run：不打 tag，上面的分发包已生成"
  exit 0
fi
git tag -a "${TAG}" -m "${TAG} · v3.1–v4.0：进门 / 读得下去 / 耐看且稳 / 清账 / 史实细节核查与形制补全" -m "自动验收：${VERIFY_NOTE}。" -m "人工验收：${MANUAL_NOTE}。清单与记录见 docs/release-checklist.md。" -m "分发包：dist/forbidden-city-${TAG}.zip（不入库）。"
echo "  已打本地 tag：${TAG}（未 push）"
echo
echo "下一步由维护者决定："
echo "  git push origin main --tags"
echo "  ./tools/verify.sh --visual      # 若本次未跑视觉档，补一次十机位回归"
