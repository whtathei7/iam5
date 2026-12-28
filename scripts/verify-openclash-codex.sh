#!/bin/sh
set -eu
if ! command -v python3 >/dev/null 2>&1 || ! python3 -I -c 'import sys, ssl, json, fcntl, http.client, argparse; sys.exit(sys.version_info < (3,8))' 2>/dev/null; then
  echo "OpenClash API 检查需要 Python 3.8+ 完整标准库及受信任的 CA 证书。请安装 python3 和 ca-bundle。" >&2
  exit 2
fi
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec python3 -I "$SCRIPT_DIR/openclash_health.py" "$@"
