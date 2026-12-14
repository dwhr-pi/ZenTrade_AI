import json
import time
import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch, Mock
import binance_test as diag


def reply(data, status=200):
    response = Mock(status=status)
    response.read.return_value = json.dumps(data).encode()
    return response


class ConfigTests(unittest.TestCase):
    def test_priority_and_fallback(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.assertIsNone(diag.configured_pair(root))
            conf = root / 'conf.js'
            conf.write_text("module.exports={binance:{key:'fixture',secret:'IHR-API-GEHEIMNIS'}}")
            self.assertIsNone(diag.configured_pair(root))
            (root / 'config.js').write_text("module.exports={binance:{apiKey:'other',apiSecret:'dummy'}}")
            self.assertEqual(diag.configured_pair(root), ('other', 'dummy'))
            conf.write_text("console.log('hidden'); module.exports={binance:{key:'first',secret:'fake'}}")
            self.assertEqual(diag.configured_pair(root), ('first', 'fake'))
            conf.write_text("throw Error('hidden')")
            with self.assertRaises(diag.DiagnosticError):
                diag.configured_pair(root)


class DiagnosticTests(unittest.TestCase):
    def setUp(self):
        client = patch.object(diag.http.client, 'HTTPSConnection')
        self.conn = client.start().return_value
        self.addCleanup(client.stop)
        inputs = patch.object(diag, 'credentials', return_value=('fixture', 'dummy'))
        inputs.start()
        self.addCleanup(inputs.stop)
        self.clock = reply(dict(serverTime=time.time_ns() // 1000000))
        self.permissions = dict(ipRestrict=True, enableReading=True,
                                enableSpotAndMarginTrading=True)

    def test_only_test_endpoint(self):
        self.conn.getresponse.side_effect = [self.clock, reply(self.permissions), reply({})]
        diag.diagnose()
        calls = self.conn.request.call_args_list
        self.assertEqual([(c.args[0], c.args[1].split('?')[0]) for c in calls],
                         [('GET', '/api/v3/time'), ('GET', '/sapi/v1/account/apiRestrictions'),
                          ('POST', '/api/v3/order/test')])
        self.assertIn('symbol=BTCUSDT', calls[-1].args[2])
        self.assertIn('&signature=', calls[-1].args[2])

    def test_missing_permissions(self):
        for field in self.permissions:
            self.conn.reset_mock()
            self.conn.getresponse.side_effect = [self.clock, reply({**self.permissions, field:False})]
            with self.assertRaises(diag.DiagnosticError):
                diag.diagnose()
            self.assertEqual(self.conn.request.call_count, 2)

    def test_rejected(self):
        self.conn.getresponse.side_effect = [self.clock, reply(dict(code=-2015), 401)]
        with self.assertRaisesRegex(diag.DiagnosticError, '-2015'):
            diag.diagnose()
        self.assertEqual(self.conn.request.call_count, 2)


if __name__ == '__main__':
    unittest.main()
