import contextlib
import importlib.util
import io
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import openclash_backup as backup


@unittest.skipUnless(importlib.util.find_spec("yaml"), "PyYAML is optional for the backup extraction tool")
class LocalBackupTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        self.source = self.root / "airport.yaml"
        self.dest = self.root / backup.DESTINATION
        self.text = """secret: control-only
rules: ['MATCH,DIRECT']
proxies:
  - {name: saved, type: socks5, server: 127.0.0.1, port: 7891, password: private-marker}
  - {name: saved, type: socks5, server: 127.0.0.1, port: 8888}
  - {name: chain, type: http, server: 127.0.0.1, port: 8888, dialer-proxy: group}
  - {name: skip, type: direct}
"""
        self.source.write_text(self.text)

    def test_existing_airport_readonly_and_separate(self):
        import yaml
        with patch.object(backup, "active_config", return_value=str(self.source)):
            nodes = backup.extract(self.root)
        self.assertFalse(self.dest.exists())
        backup.publish(self.root, nodes)
        self.assertEqual(self.source.read_text(), self.text)
        self.assertEqual(self.dest.stat().st_mode & 0o777, 0o600)
        provider = yaml.safe_load(self.dest.read_text())
        self.assertEqual(list(provider), ["proxies"])
        self.assertEqual(len(provider["proxies"]), 1)
        self.assertEqual(provider["proxies"][0]["name"], "机场 · saved")
        self.assertNotIn("control-only", self.dest.read_text())
        with self.assertRaises(backup.BackupError):
            backup.publish(self.root, nodes)
        backup.publish(self.root, nodes, True)
        with self.assertRaises(backup.BackupError):
            backup.extract(self.root, str(self.dest))

    def test_only_local_provider_cache(self):
        cfg = self.root / "providers.yaml"
        cfg.write_text("proxy-providers:\n  paid: {type: http, path: airport.yaml, url: 'https://example.org/private'}\n")
        self.assertEqual(backup.extract(self.root, "providers.yaml"), backup.extract(self.root, "airport.yaml"))
        cfg.write_text("proxy-providers:\n  paid: {type: file, path: airport.yaml}\n  extra: {type: file, path: ../outside}\n")
        with self.assertRaises(backup.BackupError):
            backup.extract(self.root, "providers.yaml")
        self.assertEqual(len(backup.extract(self.root, "providers.yaml", "paid")), 1)
        with self.assertRaises(backup.BackupError):
            backup.extract(self.root, "https://example.org/private")
        cfg.write_text("proxy-providers:\n  iam5-authorized: {type: file, path: airport.yaml}\n")
        with self.assertRaises(backup.BackupError):
            backup.extract(self.root, "providers.yaml")

    def test_iam5_primary_is_not_an_independent_airport(self):
        self.source.write_text(self.text + "proxy-groups:\n  - {name: iam5-Markets, type: select}\n")
        with self.assertRaises(backup.BackupError):
            backup.extract(self.root, "airport.yaml")

    def test_reject_links_manual_files_and_bad_refresh_without_logging_credentials(self):
        nodes = backup.extract(self.root, "airport.yaml")
        self.dest.parent.mkdir()
        self.dest.symlink_to(self.source)
        with self.assertRaises(backup.BackupError):
            backup.publish(self.root, nodes, True)
        self.dest.unlink()
        self.dest.write_text("manual")
        with self.assertRaises(backup.BackupError):
            backup.publish(self.root, nodes, True)
        self.assertEqual(self.dest.read_text(), "manual")
        self.source.write_text("proxies: [private-marker")
        output = io.StringIO()
        with contextlib.redirect_stderr(output), patch.object(sys, "argv", [
                "tool", "--root", str(self.root), "--source", "airport.yaml", "--refresh"]):
            self.assertEqual(backup.main(), 1)
        self.assertNotIn("private-marker", output.getvalue())
        self.assertEqual(self.dest.read_text(), "manual")
