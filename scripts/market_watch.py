"""Public spot trades for OpenWrt. No trading endpoints, keys or redirect handling."""
import argparse
import datetime
import fcntl
import http.client
import json
import math
import os
from pathlib import Path
import re
import ssl
import stat
import sys
import tempfile
import time

# procd starts with python -I. Only load the sibling module installed by the operator.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from openclash_health import CheckError, Controller, Target, rate_limit_seconds

ASSETS = {"BTC": ("XBTUSD", "XXBTZUSD"), "ETH": ("ETHUSD", "XETHZUSD")}
SOURCES = ("coinbase", "kraken")
MAX_AGE = 600
MAX_BODY = 262144
DEFAULT_OUTPUT = Path("/tmp/iam5-market/latest.json")


class FeedError(Exception):
    def __init__(self, reason, cooldown=0):
        super().__init__(reason)
        self.cooldown = cooldown


def endpoint(source, asset):
    symbols = ASSETS[asset]
    if source == "coinbase":
        return Target("iam5-Markets", "api.exchange.coinbase.com", f"/products/{asset}-USD/ticker", "")
    if source == "kraken":
        return Target("iam5-Markets", "api.kraken.com", "/0/public/Trades?pair=" + symbols[0] + "&count=1", "")
    raise ValueError("unknown source")


def read_feed(source, asset, controller=None):
    target = endpoint(source, asset)
    conn = http.client.HTTPSConnection("127.0.0.1" if controller else target.host,
                                       controller.proxy_port if controller else 443,
                                       timeout=8, context=ssl.create_default_context())
    try:
        if controller:
            conn.set_tunnel(target.host, 443)
            conn.connect()
            controller.check_chain(target, conn.sock.getsockname()[1])
        conn.request("GET", target.path, headers={"User-Agent": "iam5/4.0", "Accept": "application/json",
                                                  "Cache-Control": "no-cache"})
        response = conn.getresponse()
        if response.status != 200:
            pause = rate_limit_seconds(response.getheader("Retry-After")) if response.status == 429 else 0
            if response.status in (401, 403, 451):
                pause = 3600
            raise FeedError("HTTP_" + str(response.status), pause)
        body = response.read(MAX_BODY + 1)
        if len(body) > MAX_BODY:
            raise FeedError("response_too_large")
        return json.loads(body)
    finally:
        conn.close()


def quote(source, asset, payload, now):
    if not isinstance(payload, dict):
        raise FeedError("invalid_payload")
    if source == "coinbase":
        price = payload["price"]
        dt = datetime.datetime.fromisoformat(payload["time"].replace("Z", "+00:00"))
        if dt.tzinfo is None:
            raise FeedError("invalid_time")
        stamp = dt.timestamp()
    else:
        if payload.get("error") != []:
            raise FeedError("exchange_error", 900 if "rate limit" in str(payload.get("error")).lower() else 0)
        rows = payload["result"]
        key = next((symbol for symbol in ASSETS[asset] if symbol in rows), None)
        if not key or not isinstance(rows[key], list) or not rows[key]:
            raise FeedError("missing_pair")
        trade = rows[key][-1]
        if not isinstance(trade, list) or len(trade) < 3:
            raise FeedError("invalid_trade")
        price, stamp = trade[0], float(trade[2])
    if not isinstance(price, str) or not re.fullmatch(r"[0-9]{1,18}(?:\.[0-9]{1,18})?", price) or float(price) <= 0:
        raise FeedError("invalid_price")
    if not math.isfinite(stamp) or not now - MAX_AGE <= stamp <= now + 30:
        raise FeedError("stale_or_future")
    return {"price": price, "trade_time": stamp, "source": source}


def collect(pauses, reader=read_feed, controller=None, clock=time.time):
    pairs = {}
    for asset in ASSETS:
        sources = {}
        for source in SOURCES:
            try:
                if pauses.get(source, 0) > clock():
                    raise FeedError("cooldown")
                payload = reader(source, asset, controller)
                sources[source] = quote(source, asset, payload, clock())
            except FeedError as error:
                if error.cooldown:
                    pauses[source] = clock() + error.cooldown
                sources[source] = {"error": str(error)}
            except (OSError, http.client.HTTPException, CheckError):
                sources[source] = {"error": "connection_or_policy"}
            except (KeyError, IndexError, TypeError, ValueError, OverflowError, AttributeError, RecursionError):
                sources[source] = {"error": "invalid_payload"}
        pairs[asset + "/USD"] = {"sources": sources}
    now = clock()
    for item in pairs.values():
        for source, value in item["sources"].items():
            if "trade_time" in value and now - value["trade_time"] > MAX_AGE:
                item["sources"][source] = {"error": "stale_or_future"}
        item["selected"] = next((v for v in item["sources"].values() if "price" in v), None)
    return {"checked_at": now, "max_age": MAX_AGE, "ok": all(p["selected"] for p in pairs.values()), "pairs": pairs}


def publish(path, report):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    info = path.parent.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.geteuid() or info.st_mode & 0o077:
        raise PermissionError("private output directory required")
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False) as f:
        try:
            json.dump(report, f, allow_nan=False)
            f.write("\n")
            f.flush()
            os.replace(f.name, path)
        finally:
            Path(f.name).unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description="采集 BTC/USD 和 ETH/USD 最近成交价")
    parser.add_argument("--watch", type=int, help="轮询周期，至少 300 秒")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--openclash", action="store_true", help="强制经本机 iam5-Markets 组，验证实际路由")
    args = parser.parse_args()
    if args.watch is not None and args.watch < 300:
        parser.error("轮询周期至少 300 秒")
    pauses = {}
    with open(__file__, "rb") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("行情任务已运行", file=sys.stderr)
            return 2
        while True:
            start = time.monotonic()
            try:
                controller = Controller() if args.openclash else None
                report = collect(pauses, controller=controller)
            except (OSError, ValueError, CheckError):
                report = {"checked_at": time.time(), "ok": False, "error": "controller_unavailable", "pairs": {}}
            publish(args.output, report)
            print("行情", "通过" if report["ok"] else "不可用",
                  " ".join(k + "=" + (v["selected"] or {}).get("source", "none")
                           for k, v in report["pairs"].items()), flush=True)
            if not args.watch:
                return 0 if report["ok"] else 1
            time.sleep(max(1, args.watch - (time.monotonic() - start)))


if __name__ == "__main__":
    sys.exit(main())
