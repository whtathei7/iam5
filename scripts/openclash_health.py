"""Probe real API endpoints through the selected Mihomo rule groups."""

import argparse
import fcntl
import http.client
import json
import math
import os
import re
import signal
import ssl
import stat
import subprocess
import sys
import time
from collections import Counter, defaultdict
from email.utils import parsedate_to_datetime
from itertools import islice, zip_longest
from typing import NamedTuple
from urllib.parse import quote, urlencode


class Target(NamedTuple):
    policy: str
    host: str
    path: str
    secret: str
    body: bytes = None


TARGETS = {
    "codex": Target("🤖 OpenAI", "api.openai.com", "/v1/models",
                    "/etc/openclash/iam5-openai.key"),
    "antigravity": Target("🪐 Antigravity", "cloudcode-pa.googleapis.com",
                           "/v1internal:loadCodeAssist", "/etc/openclash/iam5-google.token",
                           b'{"metadata":{"ideType":"IDE_UNSPECIFIED","platform":"PLATFORM_UNSPECIFIED","pluginType":"GEMINI"}}'),
}
IAM5_POLICIES = {"codex": "iam5-Codex", "antigravity": "iam5-Antigravity"}


class CheckError(Exception):
    """Only fixed messages, never proxy errors, credentials or response bodies."""


def codex_chatgpt(version):
    # Follow the Codex client's model catalog URL. Never send a developer API key to ChatGPT.
    if not re.fullmatch(r"[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}", version):
        raise argparse.ArgumentTypeError("请填写 Codex 版本号，例如 0.180.0")
    return Target(TARGETS["codex"].policy, "chatgpt.com",
                  "/backend-api/codex/models?client_version=" + version, "")


class Result(NamedTuple):
    ok: bool
    message: str
    retry: bool = False
    cooldown: int = 0
    auth_rejected: bool = False


def rate_limit_seconds(value):
    """Accept RFC Retry-After seconds or HTTP-date. Bound missing and extreme values."""
    value = value.strip() if isinstance(value, str) else ""
    try:
        if re.fullmatch(r"[0-9]+", value):
            delay = int(value) if len(value) <= 10 else 86400
        else:
            delay = math.ceil(parsedate_to_datetime(value).timestamp() - time.time())
    except (TypeError, ValueError, OSError, OverflowError):
        delay = 0
    return min(86400, max(900, delay))


def file_stamp(path):
    # Never keep a credential or a credential hash in the watcher.
    info = os.stat(path, follow_symlinks=False)
    return info.st_dev, info.st_ino, info.st_mtime_ns, info.st_size


def read_key(path, protected=()):
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, "rb") as file:
            info = os.fstat(file.fileno())
            if not stat.S_ISREG(info.st_mode) or info.st_uid != os.geteuid() or info.st_mode & 0o077:
                raise CheckError(f"凭据必须为当前用户所有的私有文件（权限 0600） {path}")
            for other in protected:
                if os.path.exists(other) and os.path.samestat(info, os.stat(other)):
                    raise CheckError("禁止将 API 凭据用作控制器密码")
            data = file.read(8193)
    except OSError:
        raise CheckError(f"无法安全读取凭据 {path}") from None
    pattern = rb"[!-~]+\r?\n?" if protected else rb"[A-Za-z0-9._~+/-]+=*\r?\n?"
    if len(data) > 8192 or not re.fullmatch(pattern, data):
        raise CheckError(f"凭据格式无效，文件只应包含一行令牌 {path}")
    return data.strip().decode("ascii")


def uci(key):
    value = subprocess.run(["uci", "-q", "get", "openclash.config." + key],
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=5)
    return value.stdout.decode().strip() if value.returncode == 0 else ""


class Controller:
    def __init__(self, port=None, password_file=None, credentials_dir="/etc/openclash"):
        self.port = port if port is not None else int(uci("cn_port") or 9090)
        if not 0 < self.port < 65536:
            raise CheckError("控制器端口无效")
        if password_file:
            protected = [item.secret for item in TARGETS.values()]
            protected += [os.path.join(credentials_dir, os.path.basename(path)) for path in protected]
            self.password = read_key(password_file, protected)
        else:
            self.password = "" if port is not None else uci("dashboard_password")
        config = self.call("/configs")
        self.proxy_port = int(config.get("mixed-port") or config.get("port") or 0)
        if not 0 < self.proxy_port < 65536 or str(config.get("mode")).lower() != "rule":
            raise CheckError("需要启用 OpenClash 规则模式和 HTTP 或混合代理端口")

    def call(self, path, change=None):
        # The only token used with the local control API is its own password.
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=8)
        headers = {"Content-Type": "application/json"}
        if self.password:
            headers["Authorization"] = "Bearer " + self.password
        try:
            conn.request("GET" if change is None else "PUT", path,
                         body=None if change is None else json.dumps(change), headers=headers)
            res = conn.getresponse()
            if not 200 <= res.status < 300:
                raise CheckError(f"控制器请求失败 HTTP {res.status}")
            body = res.read(4 * 1024 * 1024)
            return json.loads(body) if body else {}
        except (http.client.HTTPException, OSError, ValueError):
            raise CheckError("控制器连接失败或响应无效") from None
        finally:
            conn.close()

    def group(self, policy):
        group = self.call("/proxies/" + quote(policy, safe=""))
        if group.get("type") != "Selector" or not group.get("now"):
            raise CheckError("找不到可切换的策略组，请加载最新 OpenClash 模板")
        return group

    def select(self, policy, node):
        self.call("/proxies/" + quote(policy, safe=""), {"name": node})
        if self.group(policy)["now"] != node:
            raise CheckError("控制器未确认策略变更")

    def check_chain(self, target, port):
        # Verify the actual local CONNECT flow, including the rule group, before sending auth.
        for flow in self.call("/connections").get("connections", []):
            meta = flow.get("metadata", {})
            if (str(meta.get("sourcePort")) == str(port) and meta.get("host") == target.host
                    and target.policy in flow.get("chains", [])):
                return
        raise CheckError("当前连接未经过指定策略组，检查规则和控制器连接记录")

    def candidate_nodes(self, group):
        # Mihomo's Compatible providers mirror top-level proxies and groups.
        # Keep true File, HTTP and Inline provider nodes separate from these mirrors.
        providers = self.call("/providers/proxies")["providers"]
        sources = defaultdict(list)
        members = Counter(group["all"])
        for source, provider in providers.items():
            if provider.get("vehicleType", "").lower() == "compatible":
                continue
            for node in provider.get("proxies", []):
                name = node.get("name")
                if name in members:
                    sources[name].append((source, node))

        # Even an all-provider selector can have a nested group as its current selection.
        inline = self.call("/proxies")["proxies"]
        for name, node in inline.items():
            if name in members and not node.get("provider-name"):
                sources[name].append((None, node))

        # The current selection may be a chain of groups. Never change a shared subgroup.
        active = set()
        name = group["now"]
        while name and name not in active:
            active.add(name)
            name = inline.get(name, {}).get("now")

        leaf_types = {"vless", "vmess", "trojan", "http", "socks5", "shadowsocks", "shadowsocksr",
                      "snell", "hysteria", "hysteria2", "tuic", "wireguard", "anytls"}
        buckets = defaultdict(list)
        for name, count in members.items():
            # PUT /proxies/{group} accepts only a name, so a collision cannot be resolved safely.
            if count != 1 or name in active or len(sources[name]) != 1:
                continue
            source, node = sources[name][0]
            if (node.get("all") or node.get("type", "").lower() not in leaf_types
                    or name.upper() in {"", ".", "..", "DIRECT", "REJECT", "REJECT-DROP",
                                        "GLOBAL", "PASS", "PASS-RULE", "COMPATIBLE"}
                    or source in {"", ".", ".."}):
                continue
            buckets[source].append((source, name, node))
        # Interleave by provider before spending the three-probe budget.
        for row in zip_longest(*buckets.values()):
            yield from (entry for entry in row if entry is not None)

    def candidates(self, target, group):
        # A HEAD probe can return 405/404 for the POST-only Cloud Code endpoint.
        # Use this only for preselection. The final check uses the real method over verified TLS.
        url = "https://" + target.host + target.path
        query = urlencode({"timeout": 4000, "url": url,
                           "expected": "200-299/401/404/405"})
        for source, name, node in islice(self.candidate_nodes(group), 3):
            escaped = quote(name, safe="")
            if source is not None:
                path = f"/providers/proxies/{quote(source, safe='')}/{escaped}"
                operation = "/healthcheck"
            else:
                path, operation = f"/proxies/{escaped}", "/delay"
            try:
                result = self.call(path + operation + "?" + query)
                if result.get("delay", 0) <= 0:
                    continue
                # A positive delay can still mean an unexpected HTTP status.
                if "extra" in node and self.call(path).get("extra", {}).get(url, {}).get("alive") is False:
                    continue
            except CheckError:
                continue
            yield name


def classify(status, authenticated, retry_after=None):
    if status == 401 and not authenticated:
        return Result(True, "HTTP 401，端点可达，未验证身份")
    if status == 429:
        return Result(False, "HTTP 429，已限流，不切换", cooldown=rate_limit_seconds(retry_after))
    if status in (401, 403, 451):
        return Result(False, f"HTTP {status}，身份或访问策略拒绝，不切换",
                      cooldown=3600, auth_rejected=authenticated)
    if status == 408 or 500 <= status < 600:
        return Result(False, f"HTTP {status}，服务暂不可用", True)
    if 200 <= status < 300:
        return Result(True, f"HTTP {status}，" + ("已验证 API 凭据" if authenticated else "端点可达，未验证身份"))
    return Result(False, f"HTTP {status}，检查身份、权限、配额或端点配置，不切换")


def has_api_data(target, payload):
    # An empty model catalog or an onboarding-only tier list cannot confirm usable access.
    def identifier(value):
        return isinstance(value, str) and bool(value.strip())

    if not isinstance(payload, dict) or "error" in payload:
        return False
    if target.body is None:
        if target.host == "chatgpt.com":
            models = payload.get("models")
            return isinstance(models, list) and any(
                isinstance(model, dict) and identifier(model.get("slug")) for model in models
            )
        models = payload.get("data")
        return isinstance(models, list) and any(
            isinstance(model, dict) and identifier(model.get("id")) for model in models
        )
    tier = payload.get("currentTier")
    return (isinstance(tier, dict) and identifier(tier.get("id"))) or identifier(
        payload.get("cloudaicompanionProject")
    )


def probe(controller, target, key):
    # HTTPSConnection negotiates TLS with the fixed API hostname after the local CONNECT.
    # Never place API tokens in URLs, controller calls, command arguments or redirected requests.
    if key and not target.secret:
        raise CheckError("该端点仅支持匿名连通性检查")
    conn = http.client.HTTPSConnection("127.0.0.1", controller.proxy_port, timeout=10,
                                        context=ssl.create_default_context())
    conn.set_tunnel(target.host, 443)
    try:
        conn.connect()
        controller.check_chain(target, conn.sock.getsockname()[1])
        headers = {"Accept": "application/json", "Content-Type": "application/json"}
        if key:
            headers["Authorization"] = "Bearer " + key
        conn.request("POST" if target.body else "GET", target.path, target.body, headers)
        res = conn.getresponse()
        result = classify(res.status, bool(key), res.getheader("Retry-After") if res.status == 429 else None)
        if 200 <= res.status < 300:
            try:
                raw = res.read(1024 * 1024 + 1)
                payload = json.loads(raw) if len(raw) <= 1024 * 1024 else None
            except (ValueError, RecursionError):
                payload = None
            if not has_api_data(target, payload):
                return Result(False, "API 未返回有效的模型或账户数据，无法验证权限")
            label = "模型目录" if target.body is None else "账户层级或项目"
            auth = "已认证" if key else "匿名访问，未验证身份"
            return Result(True, f"HTTP {res.status}，{auth}，已读取{label}数据")
        return result
    except ssl.SSLCertVerificationError:
        return Result(False, "TLS 证书验证失败，不切换")
    except (OSError, http.client.HTTPException) as error:
        denied = re.search(r"Tunnel connection failed: (4\d\d)", str(error))
        if denied and denied.group(1) != "408":
            return Result(False, "本地代理拒绝 CONNECT，不切换", cooldown=900)
        return Result(False, "连接失败或超时", True)
    finally:
        conn.close()


def verify(controller, target, key, failover):
    return verify_result(controller, target, key, failover).ok


def verify_result(controller, target, key, failover, probe_fn=None):
    if probe_fn is None:
        probe_fn = probe
    policy = target.policy
    group = controller.group(policy)
    original = group["now"]
    result = probe_fn(controller, target, key)
    print(policy, result.message, flush=True)
    if not failover or not result.retry or original.upper() in {"DIRECT", "🎯 全球直连"}:
        return result
    # Confirm the outage first. An auto group may have recovered on its own.
    result = probe_fn(controller, target, key)
    if not result.retry:
        print(policy, "复测", result.message, flush=True)
        return result

    for name in controller.candidates(target, group):
        if controller.group(policy)["now"] != original:
            raise CheckError("策略已被其他进程调整，停止切换")
        keep = False
        try:
            controller.select(policy, name)
            result = probe_fn(controller, target, key)
            if result.ok:
                result = probe_fn(controller, target, key)
            if result.ok:
                if controller.group(policy)["now"] != name:
                    raise CheckError("复测时策略已变更")
                keep = True
                print(policy, "已切换候选并复测通过", result.message, flush=True)
                return result
            print(policy, "候选未通过", result.message, flush=True)
            if not result.retry:
                return result
        finally:
            if not keep:
                try:
                    selected = controller.group(policy)["now"]
                    if selected == name:
                        controller.select(policy, original)
                    elif selected != original:
                        raise CheckError("策略已被手工调整")
                except CheckError:
                    raise CheckError("未能确认回滚，请立即核对当前策略") from None
    print(policy, "未找到健康候选，保留原策略", flush=True)
    return result


def run(args, pauses=None):
    try:
        controller = Controller(args.controller_port, args.controller_password_file, args.credentials_dir)
    except FileNotFoundError:
        raise CheckError("未找到 uci，请在 OpenWrt 上运行或指定本机 --controller-port") from None
    passed = True
    for service, target in TARGETS.items():
        if args.service not in ("all", service):
            continue
        try:
            if service == "codex" and args.codex_client_version:
                target = args.codex_client_version
            if getattr(args, "iam5", False):
                target = target._replace(policy=IAM5_POLICIES[service])
            path = os.path.join(args.credentials_dir, os.path.basename(target.secret))
            stamp = file_stamp(path) if args.authenticated and pauses is not None else None
            if pauses is not None and service in pauses:
                deadline, rejected = pauses[service]
                if time.monotonic() < deadline or (rejected is not None and rejected == stamp):
                    passed = False
                    continue
                del pauses[service]
            key = read_key(path) if args.authenticated else None
            result = verify_result(controller, target, key, args.failover)
            if not result.ok:
                passed = False
            if pauses is not None:
                if result.auth_rejected:
                    pauses[service] = (0, stamp)
                    print(target.policy, "暂停检查，等待凭据文件更新或重启", flush=True)
                elif result.cooldown:
                    pauses[service] = (time.monotonic() + result.cooldown, None)
                    print(target.policy, f"暂停检查至少 {result.cooldown} 秒", flush=True)
        except CheckError as error:
            print(target.policy, error, file=sys.stderr)
            passed = False
        except Exception:
            print(target.policy, "检查失败，请检查本机凭据文件和策略配置", file=sys.stderr)
            passed = False
    return passed


def main():
    parser = argparse.ArgumentParser(description="通过 OpenClash 当前策略验证 Codex 和 Antigravity 的 API 端点")
    parser.add_argument("--service", choices=["codex", "antigravity", "all"], default="all")
    parser.add_argument("--iam5", action="store_true", help="使用 iam5-Codex 和 iam5-Antigravity 选择组")
    parser.add_argument("--controller-port", type=int, help="本机 Mihomo 控制器端口，指定后不读取 UCI")
    parser.add_argument("--controller-password-file", help="本机控制器密码文件的路径，权限 0600")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--authenticated", action="store_true", help="从本机私有文件读取 API 凭据")
    mode.add_argument("--codex-client-version", type=codex_chatgpt, metavar="X.Y.Z",
                      help="按本机 Codex 版本匿名检查 ChatGPT 登录模式下的模型目录")
    parser.add_argument("--credentials-dir", default="/etc/openclash", help="iam5-openai.key 和 iam5-google.token 所在目录")
    parser.add_argument("--failover", action="store_true", help="仅在网络或服务故障时自动切换")
    parser.add_argument("--watch", type=int, metavar="SECONDS", help="持续检测，间隔至少 60 秒")
    args = parser.parse_args()
    if args.watch is not None and args.watch < 60:
        parser.error("--watch 间隔至少为 60 秒")
    signal.signal(signal.SIGTERM, signal.default_int_handler)
    with open(__file__, "rb") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise CheckError("检测任务已在运行") from None
        pauses = {} if args.watch is not None else None
        while True:
            try:
                passed = run(args, pauses)
            except CheckError as error:
                print(error, file=sys.stderr)
                passed = False
            except Exception:
                print("检测失败，请检查控制器、依赖和 OpenClash 配置", file=sys.stderr)
                passed = False
            if args.watch is None:
                return 0 if passed else 1
            time.sleep(args.watch)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except CheckError as error:
        print(error, file=sys.stderr)
        sys.exit(2)
    except KeyboardInterrupt:
        sys.exit(130)
