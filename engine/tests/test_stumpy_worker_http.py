"""Regression: Cloudflare workers.dev blocks urllib's default User-Agent (1010/403)."""
import io
import os
import sys
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from stumpy_predict import http_json, run_job


class FakeHttpResponse:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return None

    def read(self):
        return b'{"ok":true}'


class STUMPYWorkerHttpTest(unittest.TestCase):
    def test_worker_get_and_post_use_descriptive_user_agent_and_keep_auth(self):
        requests = []

        def capture(req, timeout):
            requests.append(req)
            self.assertEqual(timeout, 45)
            return FakeHttpResponse()

        with patch('stumpy_predict.urllib.request.urlopen', side_effect=capture):
            self.assertEqual(http_json('https://axisflow.example.workers.dev/api/internal/stumpy/jobs/a/input', token='private-token'), {'ok': True})
            self.assertEqual(http_json('https://axisflow.example.workers.dev/api/internal/stumpy/jobs/a', payload={'status': 'ready'}, token='private-token'), {'ok': True})
        self.assertEqual([req.get_method() for req in requests], ['GET', 'POST'])
        for req in requests:
            ua = req.get_header('User-agent')
            self.assertIsNotNone(ua, 'Worker requests must carry an explicit application User-Agent')
            self.assertIn('AxisFlow-STUMPY', ua)
            self.assertEqual(req.get_header('Authorization'), 'Bearer private-token')
        self.assertEqual(requests[1].get_header('Content-type'), 'application/json')

    def test_cloudflare_1010_response_is_diagnosable_without_exposing_token(self):
        error = urllib.error.HTTPError(
            'https://axisflow.example.workers.dev/api/internal/stumpy/jobs/a',
            403, 'Forbidden', {'Content-Type': 'text/html'},
            io.BytesIO(b'<html>Cloudflare Error 1010</html>'),
        )
        with patch('stumpy_predict.urllib.request.urlopen', side_effect=error):
            with self.assertRaisesRegex(RuntimeError, 'POST Worker HTTP 403: Cloudflare.*1010') as caught:
                http_json('https://axisflow.example.workers.dev/api/internal/stumpy/jobs/a',payload={'status':'ready'},token='private-token')
        self.assertNotIn('private-token', str(caught.exception))

    def test_preserves_initial_failure_if_callback_also_fails(self):
        calls = []

        def failing_request(url, **kwargs):
            calls.append((url, kwargs))
            if url.endswith('/input'):
                raise RuntimeError('input rejected 403')
            raise RuntimeError('callback rejected 403')

        with patch.dict(os.environ, {
                'WORKER_BASE_URL': 'https://axisflow.example.workers.dev',
                'WORKER_CALLBACK_TOKEN': 'private-token',
                'STUMPY_JOB_ID': '00000000-0000-4000-8000-000000000000',
            }), patch('stumpy_predict.http_json', side_effect=failing_request):
            with self.assertRaisesRegex(RuntimeError, 'input rejected 403.*callback rejected 403'):
                run_job()
        self.assertEqual(len(calls), 2)
        self.assertNotIn('private-token', str(calls[0][0]))


if __name__ == '__main__':
    unittest.main()
