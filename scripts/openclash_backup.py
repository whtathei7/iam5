"""Extract a local file provider from an existing OpenClash configuration.

Read-only with respect to the active config, UCI and the network. The only
write target is the operator's separate iam5 file provider.
"""
import argparse
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile

MARKER = b"# iam5 local backup v1\n"
DESTINATION = Path("proxy_provider/iam5-authorized.yaml")
LEAF_TYPES = {"vless", "vmess", "trojan", "http", "socks5", "ss", "ssr", "snell",
              "hysteria", "hysteria2", "tuic", "wireguard", "anytls", "mieru"}
MAX_SIZE = 8 * 1024 * 1024


class BackupError(Exception):
    pass


def active_config():
    result = subprocess.run(["uci", "-q", "get", "openclash.config.config_path"],
                            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=5, text=True)
    if result.returncode or not result.stdout.strip():
        raise BackupError("未能识别现用配置，请指定 --source。")
    return result.stdout.strip()


def read_yaml(root, path):
    import yaml
    if not isinstance(path, str) or not path or "://" in path:
        raise BackupError("只支持 OpenClash 工作目录内的本机 YAML 文件。")
    file = (root / path).resolve(strict=True)
    if root not in file.parents or file == root / DESTINATION or not file.is_file():
        raise BackupError("拒绝读取工作目录之外的文件或备用文件本身。")
    with file.open("rb") as source:
        data = source.read(MAX_SIZE + 1)
    if len(data) > MAX_SIZE or data.startswith(MARKER):
        raise BackupError("配置过大或已是 iam5 备用文件。")
    obj = yaml.safe_load(data)
    if not isinstance(obj, dict):
        raise BackupError("需要包含 proxies 或 proxy-providers 的本机 YAML 配置。")
    names = {group.get("name") for group in obj.get("proxy-groups") or [] if isinstance(group, dict)}
    if ("iam5-authorized" in (obj.get("proxy-providers") or {}) or
            names.intersection({"iam5-Markets", "iam5-主备", "iam5-机场备用"})):
        raise BackupError("请选择原机场的配置或缓存，不能以 iam5 主配置作为备用。")
    return obj


def extract(root, source=None, provider=None):
    cfg = read_yaml(root, source or active_config())
    if provider or not cfg.get("proxies"):
        sources = cfg.get("proxy-providers") or {}
        if provider is None and len(sources) == 1:
            provider = next(iter(sources))
        record = sources.get(provider)
        if not isinstance(record, dict):
            raise BackupError("未找到唯一来源，请用 --provider 指定原配置中的供应商名。")
        # HTTP providers are read only from an existing on-disk cache. Never
        # copy or request their URLs, update scripts or controller settings.
        cfg = read_yaml(root, record.get("path"))
    rows = cfg.get("proxies")
    if not isinstance(rows, list) or not rows:
        raise BackupError("没有可用的代理节点，保留原备用文件。")
    result = []
    names = set()
    for item in rows:
        if not isinstance(item, dict) or item.get("type") not in LEAF_TYPES or item.get("dialer-proxy"):
            continue
        name = item.get("name")
        if (not isinstance(name, str) or not name.strip() or name in names or
                not isinstance(item.get("server"), str) or not item["server"].strip() or
                not str(item.get("port", "")).isdigit() or not 1 <= int(item["port"]) <= 65535):
            continue
        names.add(name)
        result.append({**item, "name": "机场 · " + name})
    if not result:
        raise BackupError("没有可独立使用的节点，保留原备用文件。")
    return result


def publish(root, nodes, refresh=False):
    import yaml
    target = root / DESTINATION
    target.parent.mkdir(mode=0o700, exist_ok=True)
    if target.parent.is_symlink() or target.is_symlink():
        raise BackupError("拒绝写入符号链接。")
    if target.exists():
        info = target.lstat()
        if not refresh or not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or info.st_uid != os.geteuid():
            raise BackupError("已有文件未改动。仅可用 --refresh 更新本工具生成的文件。")
        with target.open("rb") as current:
            if current.readline(len(MARKER)) != MARKER:
                raise BackupError("已有手工配置，拒绝覆盖。")
    payload = MARKER + yaml.safe_dump({"proxies": nodes}, allow_unicode=True, sort_keys=False).encode("utf-8")
    if not nodes or len(payload) > MAX_SIZE:
        raise BackupError("输出为空或过大，保留旧文件。")
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as out:
        try:
            os.fchmod(out.fileno(), 0o600)
            out.write(payload)
            out.flush()
            os.fsync(out.fileno())
            os.replace(out.name, target)
        finally:
            Path(out.name).unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description="从现用 OpenClash 配置或本机缓存提取独立备用节点")
    parser.add_argument("--root", type=Path, default=Path("/etc/openclash"))
    parser.add_argument("--source", help="原机场配置文件，默认读取 UCI 中的现用路径")
    parser.add_argument("--provider", help="仅使用此代理供应商的本机缓存")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--write", action="store_true", help="首次生成备用文件")
    mode.add_argument("--refresh", action="store_true", help="更新本工具已生成的备用文件")
    args = parser.parse_args()
    try:
        root = args.root.resolve(strict=True)
        nodes = extract(root, args.source, args.provider)
        if args.write or args.refresh:
            publish(root, nodes, args.refresh)
        print("已写入备用文件" if args.write or args.refresh else "仅检查，未写入", "可独立加载的节点数", len(nodes))
        return 0
    except BackupError as error:
        print(error, file=sys.stderr)
    except ImportError:
        print("提取工具需要 PyYAML，也可直接使用现有的 proxies 文件。", file=sys.stderr)
    except Exception:
        # Parser diagnostics can contain an entire proxy line with credentials.
        print("读取或保存失败，请检查本机配置、缓存和权限。", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
