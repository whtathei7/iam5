#!/bin/sh
set -eu
umask 077

usage() {
  echo "用法: sh configure-openclash-codex.sh [--check] [--trusted-lan http://私有IPv4地址:8199/sub/all.yaml]" >&2
  exit 2
}

CHECK_ONLY=0
if [ "${1:-}" = "--check" ]; then CHECK_ONLY=1; shift; fi
LOCAL_URL="http://127.0.0.1:8199/sub/all.yaml"
PROVIDER_URL="$LOCAL_URL"
case "$#" in
  0) ;;
  1) [ "$1" = "$LOCAL_URL" ] || usage ;;
  2)
    [ "$1" = "--trusted-lan" ] || usage
    PROVIDER_URL="$2"
    host=${PROVIDER_URL#http://}
    host=${host%:8199/sub/all.yaml}
    [ "$PROVIDER_URL" = "http://$host:8199/sub/all.yaml" ] || usage
    case "$host" in *[!0-9.]*) usage ;; esac
    # 严格十进制 RFC 1918 IPv4。不接受域名、凭据、其他端口或任意 YAML 片段。
    printf '%s\n' "$host" | awk -F. '
      NF != 4 { exit 1 }
      { for (i=1; i<=4; i++) if ($i !~ /^(0|[1-9][0-9]?[0-9]?)$/ || $i>255) exit 1 }
      !($1==10 || ($1==172 && $2>=16 && $2<=31) || ($1==192 && $2==168)) { exit 1 }
    ' || usage
    ;;
  *) usage ;;
esac

BASE_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
TEMPLATE="$BASE_DIR/deploy/openclash/codex-smart.yaml.template"
TARGET="/etc/openclash/config/codex-smart.yaml"
PREVIOUS_FILE="/etc/openclash/codex-smart.previous-config"
CORE="/etc/openclash/clash"

if [ ! -r "$TEMPLATE" ]; then
  echo "缺少模板: $TEMPLATE" >&2
  exit 1
fi
WORK_DIR=$(mktemp -d "${TMPDIR:-/tmp}/iam5-openclash.XXXXXX")
TMP="$WORK_DIR/codex-smart.yaml"
FEED_TMP="$WORK_DIR/provider.yaml"
trap 'rm -f "$TMP" "$FEED_TMP"; rmdir "$WORK_DIR"' EXIT
sed "s|http://127\\.0\\.0\\.1:8199/sub/all\\.yaml|$PROVIDER_URL|" "$TEMPLATE" > "$TMP"
grep -Fxq "    url: \"$PROVIDER_URL\"" "$TMP" || { echo '订阅模板不匹配' >&2; exit 1; }
if [ "$CHECK_ONLY" = 1 ]; then
  echo '订阅地址和本机模板检查通过，未联网或修改 OpenClash。'
  exit 0
fi
if [ ! -x "$CORE" ]; then
  echo "找不到 OpenClash 内核: $CORE" >&2
  exit 1
fi

echo "检查本地筛选结果是否可访问..."
command -v curl >/dev/null 2>&1 || { echo '请先安装 curl 以安全检查本地订阅。' >&2; exit 1; }
STATUS=$(curl -q -fsS --noproxy '*' --connect-timeout 5 --max-time 15 --max-filesize 8388608 \
  -o "$FEED_TMP" -w '%{http_code}' "$PROVIDER_URL")
[ "$STATUS" = 200 ] || { echo '订阅请求未返回 200，拒绝重定向。' >&2; exit 1; }
if ! grep -q '^proxies:' "$FEED_TMP" || ! grep -Eq '^  - name:' "$FEED_TMP"; then
  echo "本地订阅为空或不是 Clash YAML；已停止切换。" >&2
  exit 1
fi

echo "使用实际内核校验 Codex 配置..."
"$CORE" -t -d /etc/openclash -f "$TMP" >/dev/null 2>&1 || {
  echo '内核校验失败，未切换。请在本机检查配置和订阅格式。' >&2
  exit 1
}

OLD_CONFIG=$(uci -q get openclash.config.config_path || true)
OLD_ENABLE=$(uci -q get openclash.config.enable || true)
OLD_SMART=$(uci -q get openclash.config.auto_smart_switch || true)
OLD_LGBM=$(uci -q get openclash.config.smart_enable_lgbm || true)
OLD_COLLECT=$(uci -q get openclash.config.smart_collect || true)
OLD_ASN=$(uci -q get openclash.config.smart_prefer_asn || true)
OLD_TOLERANCE=$(uci -q get openclash.config.smart_tolerance || true)
OLD_TEST_URL=$(uci -q get openclash.config.urltest_address_mod || true)
OLD_TEST_INTERVAL=$(uci -q get openclash.config.urltest_interval_mod || true)
if [ -L "$PREVIOUS_FILE" ] || [ -L "$TARGET" ]; then
  echo '拒绝覆盖指向其他文件的软链接。' >&2
  exit 1
fi
printf '%s\n' "$OLD_CONFIG" > "$PREVIOUS_FILE"
chmod 600 "$PREVIOUS_FILE"
mkdir -p /etc/openclash/config
cp "$TMP" "$TARGET"
chmod 600 "$TARGET"
rm -f "$TMP"

# OpenClash 0.47.x 会把 url-test 自动转换为 Smart；关闭训练数据和 LightGBM，减少内存与闪存写入。
uci -q set openclash.config.auto_smart_switch='1'
uci -q set openclash.config.smart_enable_lgbm='0'
uci -q set openclash.config.smart_collect='0'
uci -q set openclash.config.smart_prefer_asn='0'
uci -q set openclash.config.smart_tolerance='100'
uci -q set openclash.config.urltest_address_mod='0'
uci -q set openclash.config.urltest_interval_mod='0'
uci -q set openclash.config.config_path="$TARGET"
uci -q set openclash.config.enable='1'
uci -q commit openclash

echo "切换配置并重启 OpenClash..."
/etc/init.d/openclash restart
sleep 2
ACTIVE_CONFIG=0
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if ps w | grep -F "$TARGET" | grep -v grep >/dev/null 2>&1; then
    ACTIVE_CONFIG=1
    break
  fi
  sleep 2
done

if [ "$ACTIVE_CONFIG" != 1 ]; then
  echo "OpenClash 未成功启动，恢复旧配置: $OLD_CONFIG" >&2
  restore_value() {
    key="$1"
    value="$2"
    if [ -n "$value" ]; then
      uci -q set "openclash.config.$key=$value"
    else
      uci -q delete "openclash.config.$key" || true
    fi
  }
  restore_value config_path "$OLD_CONFIG"
  restore_value enable "$OLD_ENABLE"
  restore_value auto_smart_switch "$OLD_SMART"
  restore_value smart_enable_lgbm "$OLD_LGBM"
  restore_value smart_collect "$OLD_COLLECT"
  restore_value smart_prefer_asn "$OLD_ASN"
  restore_value smart_tolerance "$OLD_TOLERANCE"
  restore_value urltest_address_mod "$OLD_TEST_URL"
  restore_value urltest_interval_mod "$OLD_TEST_INTERVAL"
  uci -q commit openclash
  if [ -n "$OLD_CONFIG" ]; then
    /etc/init.d/openclash restart || true
  fi
  exit 1
fi

echo "已启用 $TARGET"
echo "原配置记录在 $PREVIOUS_FILE"
echo "下一步: sh scripts/verify-openclash-codex.sh"
