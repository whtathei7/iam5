"""Offline Mihomo controller fixtures for subscription and inline proxy selection."""
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import openclash_health as health


def provider(kind, *names):
    return {"vehicleType": kind, "proxies": [{"name": name, "type": "Vless"} for name in names]}


class ProviderTests(unittest.TestCase):
    def setUp(self):
        self.controller = object.__new__(health.Controller)

    def nodes(self, group, providers, inline):
        catalog = {"/providers/proxies": {"providers": providers}, "/proxies": {"proxies": inline}}
        self.controller.call = Mock(side_effect=catalog.__getitem__)
        return [(source, node) for source, node, _ in self.controller.candidate_nodes(group)]

    def test_interleave_providers_in_group_order_and_exclude_nonmembers(self):
        providers = {
            "B": provider("File", "b1", "b2"),
            "C": provider("Inline", "c1"),
            "A": provider("HTTP", "a1", "a2", "a3", "outside"),
        }
        group = {"now": "a1", "all": ["a1", "a3", "a2", "b1", "b2", "c1", "local"]}
        self.assertEqual(self.nodes(group, providers, {"local": {"type": "Trojan"}}),
                         [("A", "a3"), ("B", "b1"), ("C", "c1"), (None, "local"),
                          ("A", "a2"), ("B", "b2")])

    def test_skip_duplicate_names_across_sources_and_within_group(self):
        providers = {
            "A": provider("HTTP", "shared", "shadow", "repeat", "safe"),
            "B": provider("File", "shared", "twice", "twice"),
        }
        group = {"now": "current", "all": ["current", "shared", "shadow", "repeat",
                                           "repeat", "twice", "safe", "local"]}
        inline = {"shadow": {"type": "Trojan"}, "local": {"type": "HTTP"}}
        self.assertEqual(self.nodes(group, providers, inline), [("A", "safe"), (None, "local")])

    def test_nested_current_leaf_and_compatible_mirrors(self):
        providers = {
            "default": provider("Compatible", "local", "mirror-only"),
            "selector": provider("Compatible", "active", "spare"),
            "feed": provider("Inline", "active", "spare"),
        }
        group = {"now": "outer", "all": ["outer", "active", "spare", "local", "mirror-only"]}
        inline = {
            "outer": {"type": "Selector", "now": "auto", "all": ["auto"]},
            "auto": {"type": "Fallback", "now": "active", "all": ["active", "spare"]},
            "spare": {"type": "Vless", "provider-name": "feed"},
            "local": {"type": "Shadowsocks"},
        }
        self.assertEqual(self.nodes(group, providers, inline), [("feed", "spare"), (None, "local")])

    def test_nested_group_without_compatible_mirrors(self):
        providers = {"feed": provider("HTTP", "active", "spare")}
        group = {"now": "auto", "all": ["auto", "active", "spare"]}
        inline = {"auto": {"type": "Fallback", "now": "active", "all": ["active", "spare"]}}
        self.assertEqual(self.nodes(group, providers, inline), [("feed", "spare")])

    def test_healthcheck_escapes_each_provider_and_node_segment_and_checks_url_status(self):
        source, name = "A/甲 +", "B/乙 ?#"
        feed = provider("HTTP", name)
        feed["proxies"][0]["extra"] = {}
        target = health.TARGETS["antigravity"]
        url = "https://" + target.host + target.path
        self.controller.call = Mock(side_effect=[
            {"providers": {source: feed}}, {"proxies": {"ok": {"type": "Trojan"}}},
            {"delay": 12}, {"extra": {url: {"alive": False}}}, {"delay": 18},
        ])
        group = {"now": "current", "all": ["current", name, "ok"]}
        self.assertEqual(list(self.controller.candidates(target, group)), ["ok"])
        requests = [urlsplit(call.args[0]) for call in self.controller.call.call_args_list]
        path = "/providers/proxies/A%2F%E7%94%B2%20%2B/B%2F%E4%B9%99%20%3F%23"
        self.assertEqual([r.path for r in requests[2:]], [path + "/healthcheck", path, "/proxies/ok/delay"])
        self.assertEqual(parse_qs(requests[2].query)["url"], [url])
