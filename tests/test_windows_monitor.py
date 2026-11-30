from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import tempfile
import threading
import time
import unittest
from unittest.mock import Mock, patch

from token_tv.live import handler
from token_tv.sources import load_config
from token_tv.state import UsageStore


class WindowsMonitorTests(unittest.TestCase):
    def test_empty_provider_list_requires_an_explicit_local_desktop_mode(self):
        with tempfile.TemporaryDirectory() as directory:
            config = Path(directory) / 'config.json'
            config.write_text(json.dumps({'local_only': True, 'display_enabled': False, 'accounts': []}))
            with self.assertRaises(ValueError):
                load_config(config)
            self.assertEqual(load_config(config, allow_empty=True)['accounts'], [])
            config.write_text(json.dumps({'display_enabled': False, 'accounts': []}))
            with self.assertRaises(ValueError):
                load_config(config, allow_empty=True)
        monitor = UsageStore([], fetch=Mock(side_effect=AssertionError('Unexpected provider call')))
        monitor.refresh()
        self.assertEqual(monitor.snapshot()['accounts'], {})
        self.assertGreater(monitor.snapshot()['updated_at'], 0)

    def test_desktop_feed_is_filtered_and_resists_cross_site_reads(self):
        now = int(time.time())
        store = Mock()
        store.snapshot.side_effect = lambda: {'accounts': {
            'a': {'provider': 'codex', 'status': 'ok', 'identity_verified': True,
                  'quota_origin': 'codex_official_cli', 'fetched_at': now,
                  'ordinary_usage_allowed': True,
                  'email': 'sample@example.invalid',
                  'windows': [{'label': 'WEEK', 'used_percent': 32, 'resets_at': now + 2000}]}
        }}
        with ThreadingHTTPServer(('127.0.0.1', 0), handler(store)) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()

            def read(headers):
                connection = HTTPConnection('127.0.0.1', server.server_port, timeout=3)
                try:
                    connection.request('GET', '/desktop/status', headers=headers)
                    response = connection.getresponse()
                    return response.status, response.read()
                finally:
                    connection.close()

            try:
                client = {'X-AI-Desk-Client': 'windows-v1'}
                with patch('token_tv.gemini_usage.read_gemini_record', return_value=None) as gemini:
                    self.assertEqual(read({})[0], 403)
                    self.assertEqual(read({**client, 'Origin': 'https://other.invalid'})[0], 403)
                    self.assertEqual(read({**client, 'Sec-Fetch-Site': 'cross-site'})[0], 403)
                    self.assertEqual(read({**client, 'Host': 'outside.invalid'})[0], 403)
                    gemini.assert_not_called()
                    status, body = read(client)
                self.assertEqual(status, 200)
                result = json.loads(body)
                self.assertEqual(result['desktop_protocol'], 1)
                self.assertEqual(result['providers']['codex']['weekly']['remaining'], 68)
                self.assertIsNone(result['providers']['gemini']['weekly'])
                self.assertNotIn('accounts', result)
                self.assertNotIn(b'sample@example.invalid', body)
            finally:
                server.shutdown()
                thread.join()
