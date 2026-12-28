import json
import tempfile
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import market_watch as market

NOW = 1735689600
TICK = {"price": "90000.01", "time": "2025-01-01T00:00:00.000000Z"}


def fixture(source, asset, controller):
    if source == "coinbase":
        return TICK.copy()
    return {"error": [], "result": {market.ASSETS[asset][1]: [["89999.5", "0.2", NOW, "b", "l", ""]]}}


class MarketTest(unittest.TestCase):
    def test_only_public_endpoints(self):
        for symbol, pair in [("BTC", "XBTUSD"), ("ETH", "ETHUSD")]:
            self.assertEqual(market.endpoint("kraken", symbol).path, "/0/public/Trades?pair=" + pair + "&count=1")
            target = market.endpoint("coinbase", symbol)
            self.assertEqual(target.path, f"/products/{symbol}-USD/ticker")
            self.assertEqual(target.policy, "iam5-Markets")
            self.assertFalse(target.secret)

    def test_two_pairs_independent_fallback_and_recovery(self):
        def broken(source, asset, controller):
            if source == "coinbase" and asset == "BTC":
                raise TimeoutError()
            return fixture(source, asset, controller)
        result = market.collect({}, broken, clock=lambda: NOW)
        self.assertTrue(result["ok"])
        self.assertEqual(result["pairs"]["BTC/USD"]["selected"]["source"], "kraken")
        self.assertEqual(result["pairs"]["ETH/USD"]["selected"]["source"], "coinbase")
        restored = market.collect({}, fixture, clock=lambda: NOW)
        self.assertEqual(restored["pairs"]["BTC/USD"]["selected"]["price"], "90000.01")

    def test_reject_stale_future_nonfinite_wrong_pair_and_exchange_errors(self):
        for payload in [dict(TICK, time="2024-12-31T23:49:00Z"), dict(TICK, time="2025-01-01T00:01:00Z"),
                        dict(TICK, price="NaN"), dict(TICK, price="0"), dict(TICK, price="-1")]:
            with self.assertRaises(market.FeedError):
                market.quote("coinbase", "BTC", payload, NOW)
        for payload in [fixture("kraken", "ETH", None), {"error": ["EGeneral:Invalid arguments"]},
                        {"error": [], "result": {"XXBTZUSD": [["100", "1", "NaN"]]}}]:
            with self.assertRaises(market.FeedError):
                market.quote("kraken", "BTC", payload, NOW)
        invalid = market.collect({}, lambda *a: {}, clock=lambda: NOW)
        self.assertFalse(invalid["ok"])
        self.assertIsNone(invalid["pairs"]["BTC/USD"]["selected"])

    def test_429_pauses_both_pairs_from_that_source(self):
        calls = []
        def limited(source, asset, controller):
            calls.append(source)
            if source == "coinbase":
                raise market.FeedError("HTTP_429", 900)
            return fixture(source, asset, controller)
        pauses = {}
        for i in (0, 300, 600):
            self.assertTrue(market.collect(pauses, limited, clock=lambda: NOW+i)["ok"])
        self.assertEqual(calls.count("coinbase"), 1)
        self.assertEqual(calls.count("kraken"), 6)

    def test_chain_check_tls_no_redirect_and_retry_after(self):
        with patch.object(market.http.client, "HTTPSConnection") as factory:
            conn = factory.return_value
            controller = Mock(proxy_port=7890)
            conn.sock.getsockname.return_value = ("127.0.0.1", 55555)
            res = Mock(status=200)
            res.read.return_value = json.dumps(TICK).encode("ascii")
            conn.getresponse.return_value = res
            self.assertEqual(market.read_feed("coinbase", "BTC", controller), TICK)
            self.assertTrue(factory.call_args.kwargs["context"].check_hostname)
            conn.set_tunnel.assert_called_once_with("api.exchange.coinbase.com", 443)
            controller.check_chain.assert_called_once_with(market.endpoint("coinbase", "BTC"), 55555)
            self.assertNotIn("Authorization", conn.request.call_args.kwargs["headers"])
            for code in (302, 429):
                res.status = code
                res.getheader.return_value = "1800"
                with self.assertRaises(market.FeedError) as raised:
                    market.read_feed("kraken", "ETH")
                self.assertEqual(raised.exception.cooldown, 1800 if code == 429 else 0)
            self.assertEqual(conn.request.call_count, 3)
            self.assertEqual(conn.close.call_count, 3)

    def test_private_output_replaces_invalid_with_explicit_failure(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "feed" / "latest.json"
            market.publish(path, market.collect({}, fixture, clock=lambda: NOW))
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertTrue(json.loads(path.read_text())["ok"])
            market.publish(path, market.collect({}, lambda *args: {}, clock=lambda: NOW))
            self.assertFalse(json.loads(path.read_text())["ok"])
            self.assertNotIn("price", path.read_text())
            path.parent.chmod(0o755)
            with self.assertRaises(PermissionError):
                market.publish(path, {})
