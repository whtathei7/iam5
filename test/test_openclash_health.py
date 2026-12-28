"""Offline checks. Run python3 -B -m unittest discover -s test -p 'test_openclash_health.py'."""
import argparse
import contextlib
import io
import os
from pathlib import Path
import sys
import tempfile
import unittest
from email.utils import formatdate
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import openclash_health as health


OPENAI = health.TARGETS["codex"]
GOOGLE = health.TARGETS["antigravity"]


class ControllerStub:
    def __init__(self):
        self.selected = "first"
        self.updates = []

    def group(self, policy):
        return {"now": self.selected, "all": ["first", "second"]}

    def select(self, policy, node):
        self.updates.append(node)
        self.selected = node

    def candidates(self, target, group):
        yield "second"


class HealthTests(unittest.TestCase):
    def setUp(self):
        self.controller = ControllerStub()
        self.output = io.StringIO()
        redirect = contextlib.redirect_stdout(self.output)
        redirect.__enter__()
        self.addCleanup(redirect.__exit__, None, None, None)

    def statuses(self, codes, failover=True, key=None):
        results = [health.classify(code, bool(key)) for code in codes]
        with patch.object(health, "probe", side_effect=results) as probe:
            ok = health.verify(self.controller, OPENAI, key, failover)
            self.assertEqual(probe.call_count, len(codes))
            return ok

    def test_anonymous_401_only_verifies_network(self):
        self.assertTrue(self.statuses([401]))
        self.assertIn("未验证身份", self.output.getvalue())
        self.assertEqual(self.controller.updates, [])

    def test_auth_policy_and_quota_fail_without_switching_or_logging_secrets(self):
        for code in (401, 403, 429, 451):
            self.assertFalse(self.statuses([code], key="private-marker"))
        self.assertNotIn("private-marker", self.output.getvalue())
        self.assertEqual(self.controller.updates, [])

    def test_read_only_and_transient_errors(self):
        self.assertFalse(self.statuses([503], failover=False))
        self.assertTrue(self.statuses([503, 401]))
        self.assertEqual(self.controller.updates, [])

    def test_persistent_error_switches_and_probes_candidate_twice(self):
        self.assertTrue(self.statuses([503, 504, 401, 401]))
        self.assertEqual(self.controller.updates, ["second"])

    def test_failed_recheck_restores_selection(self):
        self.assertFalse(self.statuses([500, 500, 401, 500]))
        self.assertEqual(self.controller.updates, ["second", "first"])

    def test_rate_limit_after_switch_restores_selection(self):
        self.assertFalse(self.statuses([500, 500, 429], key="private-marker"))
        self.assertEqual(self.controller.updates, ["second", "first"])

    def test_retry_after_seconds_http_date_defaults_and_limits(self):
        now = 1700000000
        with patch.object(health.time, "time", return_value=now):
            for raw, expected in [
                (None, 900), ("not a date", 900), ("0", 900), (" 1800 ", 1800),
                (formatdate(now + 2700, usegmt=True), 2700),
                (formatdate(now - 60, usegmt=True), 900), ("999999999999", 86400)
            ]:
                self.assertEqual(health.classify(429, True, raw).cooldown, expected)
        for code in (403, 451):
            self.assertEqual(health.classify(code, False).cooldown, 3600)

    def test_watch_skips_only_the_throttled_service_until_deadline(self):
        # Three watch cycles. Neither the controller nor either API is contacted.
        with patch.object(health, "Controller", return_value=self.controller), \
                patch.object(health.http.client, "HTTPSConnection") as factory, \
                patch.object(health.signal, "signal"), \
                patch.object(health.time, "sleep", side_effect=[None, None, KeyboardInterrupt]), \
                patch.object(health.time, "monotonic", side_effect=[0, 900, 1800]), \
                patch.object(sys, "argv", ["health", "--watch", "900", "--failover"]):
            self.controller.proxy_port = 7890
            self.controller.check_chain = Mock()
            conn = factory.return_value
            conn.sock.getsockname.return_value = ("127.0.0.1", 12345)
            limited = Mock(status=429)
            limited.getheader.return_value = "1800"
            conn.getresponse.side_effect = [limited] + [Mock(status=401)] * 4
            with self.assertRaises(KeyboardInterrupt):
                health.main()
            limited.getheader.assert_called_once_with("Retry-After")
            self.assertEqual([call.args[0] for call in conn.request.call_args_list],
                             ["GET", "POST", "POST", "GET", "POST"])
            self.assertEqual(self.controller.updates, [])

    def test_authenticated_denial_waits_for_credential_update_and_leaves_other_service_running(self):
        for code in (401, 403, 451):
            with tempfile.TemporaryDirectory() as tmp, \
                    patch.object(health, "Controller", return_value=self.controller), \
                    patch.object(health, "probe") as probe:
                args = argparse.Namespace(controller_port=9090, controller_password_file=None,
                                          credentials_dir=tmp, service="all", codex_client_version=None,
                                          authenticated=True, failover=True)
                for target in (OPENAI, GOOGLE):
                    path = Path(tmp, Path(target.secret).name)
                    path.write_text("private-marker")
                    path.chmod(0o600)
                probe.side_effect = [health.classify(code, True)] + [health.classify(200, True)] * 4
                pauses = {}
                self.assertFalse(health.run(args, pauses))
                self.assertFalse(health.run(args, pauses))
                Path(tmp, Path(OPENAI.secret).name).write_text("updated-private-marker")
                self.assertTrue(health.run(args, pauses))
                self.assertEqual([call.args[1] for call in probe.call_args_list],
                                 [OPENAI, GOOGLE, GOOGLE, OPENAI, GOOGLE])
                self.assertEqual(self.controller.updates, [])
                self.assertNotIn("private-marker", self.output.getvalue())

    def test_throttle_during_failover_rolls_back_and_retains_cooldown(self):
        with patch.object(health, "probe", side_effect=[health.classify(503, True)] * 2
                          + [health.classify(429, True, "3600")]):
            result = health.verify_result(self.controller, GOOGLE, "private-marker", True)
            self.assertEqual(result.cooldown, 3600)
            self.assertFalse(result.retry)
            self.assertEqual(self.controller.updates, ["second", "first"])

    def test_one_service_error_does_not_skip_the_other(self):
        args = argparse.Namespace(controller_port=9090, controller_password_file=None, credentials_dir=".",
                                  service="all", codex_client_version=None, authenticated=False, failover=True)
        with patch.object(health, "Controller", return_value=self.controller), \
                patch.object(health, "probe", side_effect=[ValueError("private-marker"),
                                                         health.classify(401, False)]) as probe, \
                contextlib.redirect_stderr(self.output):
            self.assertFalse(health.run(args, {}))
            self.assertEqual([call.args[1] for call in probe.call_args_list], [OPENAI, GOOGLE])
            self.assertNotIn("private-marker", self.output.getvalue())

    def test_interrupted_check_restores_selection(self):
        down = health.classify(503, False)
        with patch.object(health, "probe", side_effect=[down, down, KeyboardInterrupt]):
            with self.assertRaises(KeyboardInterrupt):
                health.verify(self.controller, OPENAI, None, True)
        self.assertEqual(self.controller.updates, ["second", "first"])

    def test_does_not_override_manual_direct(self):
        for name in ["DIRECT", "🎯 全球直连"]:
            self.controller.selected = name
            self.assertFalse(self.statuses([502]))
        self.assertEqual(self.controller.updates, [])

    def test_codex_chatgpt_model_catalog_is_anonymous_only(self):
        target = health.codex_chatgpt("0.180.0")
        self.assertEqual(target.host, "chatgpt.com")
        self.assertEqual(target.path, "/backend-api/codex/models?client_version=0.180.0")
        with self.assertRaises(argparse.ArgumentTypeError):
            health.codex_chatgpt("0.180.0&redirect=x")
        with self.assertRaises(health.CheckError):
            health.probe(self.controller, target, "private-marker")

    def test_private_files_and_controller_separation(self):
        with tempfile.TemporaryDirectory() as tmp:
            filename = Path(tmp) / "iam5-openai.key"
            filename.write_text("private-marker\n")
            filename.chmod(0o600)
            self.assertEqual(health.read_key(filename), "private-marker")
            alias = Path(tmp) / "password"
            os.link(filename, alias)
            with self.assertRaises(health.CheckError):
                health.Controller(9090, alias, tmp)
            filename.chmod(0o640)
            with self.assertRaises(health.CheckError):
                health.read_key(filename)
            filename.chmod(0o600)
            alias.unlink()
            alias.symlink_to(filename)
            with self.assertRaises(health.CheckError):
                health.read_key(alias)
            filename.write_text("value\r\nX-Forged: x")
            with self.assertRaises(health.CheckError):
                health.read_key(filename)

    def test_verified_tunnel_and_fixed_requests(self):
        for target, method, body in [
            (OPENAI, "GET", b'{"data":[{"id":"example"}]}'),
            (GOOGLE, "POST", b'{"currentTier":{"id":"example"}}'),
        ]:
            with patch.object(health.http.client, "HTTPSConnection") as factory:
                local = Mock(proxy_port=7890)
                conn = factory.return_value
                conn.sock.getsockname.return_value = ("127.0.0.1", 12345)
                conn.getresponse.return_value = Mock(status=200)
                conn.getresponse.return_value.read.return_value = body
                self.assertTrue(health.probe(local, target, "private-marker").ok)
                self.assertEqual(factory.call_args.args, ("127.0.0.1", 7890))
                self.assertTrue(factory.call_args.kwargs["context"].check_hostname)
                conn.set_tunnel.assert_called_once_with(target.host, 443)
                local.check_chain.assert_called_once_with(target, 12345)
                self.assertNotIn("private-marker", str(local.mock_calls))
                args = conn.request.call_args.args
                self.assertEqual(args[:3], (method, target.path, target.body))
                self.assertEqual(args[3]["Authorization"], "Bearer private-marker")

    def test_anonymous_success_still_requires_api_data(self):
        with patch.object(health.http.client, "HTTPSConnection") as factory:
            conn = factory.return_value
            local = Mock(proxy_port=7890)
            res = Mock(status=200)
            conn.getresponse.return_value = res
            for body in [b"<html>login required</html>", b"{}", b'{"data":[]}']:
                res.read.return_value = body
                self.assertFalse(health.probe(local, OPENAI, None).ok)
            res.read.return_value = b'{"models":[{"slug":"example"}]}'
            target = health.codex_chatgpt("0.180.0")
            ok = health.probe(local, target, None)
            self.assertTrue(ok.ok)
            self.assertIn("未验证身份", ok.message)
            res.read.return_value = b'{"models":[{}]}'
            self.assertFalse(health.probe(local, target, None).ok)

    def test_authenticated_health_requires_meaningful_data(self):
        for invalid in [None, {}, {"data": []}, {"data": [{}]}, {"data": [{"id": " "}]},
                        {"error": {}, "data": [{"id": "example"}]}]:
            self.assertFalse(health.has_api_data(OPENAI, invalid))
        for invalid in [None, {}, {"currentTier": None}, {"currentTier": {}}, {"currentTier": {"id": 1}},
                        {"allowedTiers": [{"id": "possible"}]}, {"cloudaicompanionProject": "  "}]:
            self.assertFalse(health.has_api_data(GOOGLE, invalid))
        self.assertTrue(health.has_api_data(GOOGLE, {"cloudaicompanionProject": "test-project"}))

    def test_switch_to_an_empty_authenticated_response_rolls_back(self):
        for target, empty in [(OPENAI, b'{"data":[]}'), (GOOGLE, b'{"currentTier":null}')]:
            controller = ControllerStub()
            controller.proxy_port = 7890
            controller.check_chain = Mock()
            with patch.object(health.http.client, "HTTPSConnection") as factory:
                conn = factory.return_value
                conn.sock.getsockname.return_value = ("127.0.0.1", 12345)
                success = Mock(status=200)
                success.read.return_value = empty
                conn.getresponse.side_effect = [Mock(status=503), Mock(status=503), success]
                self.assertFalse(health.verify(controller, target, "private-marker", True))
                self.assertEqual(controller.updates, ["second", "first"])
                self.assertEqual(controller.selected, "first")

    def test_wrong_policy_blocks_credential_and_redirects_are_not_followed(self):
        with patch.object(health.http.client, "HTTPSConnection") as factory:
            local = Mock(proxy_port=7890)
            local.check_chain.side_effect = health.CheckError("wrong group")
            conn = factory.return_value
            with self.assertRaises(health.CheckError):
                health.probe(local, GOOGLE, "private-marker")
            conn.request.assert_not_called()
            local.check_chain.side_effect = None
            conn.getresponse.return_value = Mock(status=302)
            self.assertFalse(health.probe(local, GOOGLE, "private-marker").ok)
            self.assertEqual(conn.request.call_count, 1)

    def test_inline_candidate_must_be_group_leaf_and_supported_type(self):
        controller = object.__new__(health.Controller)
        controller.call = Mock(side_effect=[
            {"providers": {}},
            {"proxies": {"DIRECT": {"type": "Direct"}, "a": {"type": "Trojan"},
                         "b": {"type": "Vless"}, "other": {"type": "Vless"},
                         "auto": {"type": "Fallback", "all": ["a"]}, "bad": {"type": "Reject"}}},
            {"delay": 120},
        ])
        group = {"now": "a", "all": ["DIRECT", "auto", "a", "b", "bad"]}
        self.assertEqual(list(controller.candidates(OPENAI, group)), ["b"])
        self.assertIn("/proxies/b/delay?", controller.call.call_args.args[0])

    def test_provider_candidate_uses_provider_endpoint(self):
        controller = object.__new__(health.Controller)
        controller.call = Mock(side_effect=[
            {"providers": {"codex-local": {"proxies": [{"type": "Trojan", "name": "b"}]}}},
            {"proxies": {"a": {"type": "Trojan"}}},
            {"delay": 120},
        ])
        self.assertEqual(list(controller.candidates(GOOGLE, {"now": "a", "all": ["a", "b"]})), ["b"])
        self.assertIn("/providers/proxies/codex-local/b/healthcheck?", controller.call.call_args.args[0])

    def test_candidate_healthcheck_budget_includes_failed_head_requests(self):
        controller = object.__new__(health.Controller)
        nodes = {name: {"type": "Trojan"} for name in "abcdef"}
        controller.call = Mock(side_effect=[
            {"providers": {}}, {"proxies": nodes},
            health.CheckError("timeout"), {"delay": 0}, {"delay": 20}
        ])
        group = {"now": "a", "all": list(nodes)}
        self.assertEqual(list(controller.candidates(OPENAI, group)), ["d"])
        self.assertEqual(controller.call.call_count, 5)
