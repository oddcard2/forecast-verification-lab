import functools
import http.server
import json
import os
from pathlib import Path
import threading
import unittest

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEY = 'forecast-verification-lab-v1'


class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
        cls.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_port}/'
        cls.pw = sync_playwright().start()
        executable = os.environ.get('CHROMIUM_EXECUTABLE')
        cls.browser = cls.pw.chromium.launch(**({'executable_path': executable} if executable else {}))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def setUp(self):
        self.context = self.browser.new_context(accept_downloads=True)
        self.addCleanup(self.context.close)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.goto(self.url)

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def click(self, selector):
        self.page.locator(selector).click()

    def stored(self):
        return self.page.evaluate('(key) => JSON.parse(localStorage.getItem(key))', KEY)

    def blind(self):
        for title in ('Metrics comparison', 'Confusion matrices', 'Decision history'):
            expect(self.page.get_by_role('heading', name=title, exact=True)).to_have_count(0)

    def create(self, choice='first', swap=False, name='Fixture'):
        self.click('#generate')
        self.page.locator('#pairName').fill(name)
        self.page.evaluate('(swap) => { Math.random = () => swap ? 0.1 : 0.9 }', swap)
        self.click('#beginVote')
        self.blind()
        self.page.locator('#confidence').select_option('high')
        self.page.locator('#comment').fill('<img src=x onerror=alert(1)>')
        self.click(f'[data-vote="{choice}"]')
        expect(self.page.get_by_role('heading', name='Metrics comparison')).to_be_visible()
        return self.stored()['pairs'][-1]

    def test_generation_edit_regeneration_and_blind_voting(self):
        self.page.locator('#oPct').fill('40')
        self.page.locator('#oPct').press('Tab')
        expect(self.page.locator('#o')).to_have_value('12')
        self.page.locator('#p1').fill('0')
        self.page.locator('#p1').press('Tab')
        expect(self.page.locator('#t1')).to_have_value('0')
        expect(self.page.locator('#t1Pct')).to_be_disabled()
        self.click('#generate')
        expect(self.page.locator('.seq tbody tr')).to_have_count(3)
        expect(self.page.locator('.seq tbody tr:first-child td')).to_have_count(30)
        before = self.page.evaluate('draft.fact[0]')
        self.click('[data-cell="0,0"]')
        self.assertEqual(self.page.evaluate('draft.fact[0]'), 1-before)
        before = self.page.evaluate('draft.forecasts.map(f=>matrix(draft.fact,f))')
        self.click('#regenerate')
        self.assertEqual(self.page.evaluate('draft.forecasts.map(f=>matrix(draft.fact,f))'), before)
        self.page.evaluate('Math.random=()=>0.1')
        self.click('#beginVote')
        self.blind()
        self.click('[data-vote="first"]')
        pair = self.stored()['pairs'][0]
        self.assertEqual(pair['decisions'][0]['preference'], 'second')
        self.assertTrue(pair['decisions'][0]['initial'])
        expect(self.page.locator('.matrix')).to_have_count(3)
        expect(self.page.get_by_role('heading', name='Decision history')).to_be_visible()

    def test_repeat_vote_storage_and_analytics(self):
        p = self.create(swap=True)
        self.assertEqual(p['decisions'][0]['preference'], 'second')
        self.assertEqual(p['decisions'][0]['confidence'], 'high')
        expect(self.page.get_by_text('<img src=x onerror=alert(1)>', exact=True)).to_be_visible()
        expect(self.page.locator('img[src="x"]')).to_have_count(0)
        self.click('[data-mode="select"]')
        self.click('#next')
        self.blind()
        self.click('#next')  # skip
        self.assertEqual(len(self.stored()['pairs'][0]['decisions']), 1)
        self.click('[data-vote="equal"]')
        self.assertEqual([d['preference'] for d in self.stored()['pairs'][0]['decisions']], ['second','equal'])
        self.page.reload()
        self.assertEqual(len(self.stored()['pairs'][0]['decisions']), 2)
        self.click('[data-mode="analytics"]')
        expect(self.page.get_by_role('heading', name='Human–metric agreement')).to_be_visible()
        expect(self.page.get_by_role('heading', name='Pairwise agreement between metrics')).to_be_visible()
        self.page.get_by_text('Optional metrics', exact=True).click()
        self.page.locator('[data-metric="csi"]').check()
        expect(self.page.get_by_role('cell', name='CSI', exact=True).first).to_be_visible()
        self.page.reload()
        self.assertIn('csi', self.stored()['enabled'])

    def test_export_import_duplicate_delete_and_invalid_import(self):
        original = self.create(name='Backup fixture')
        self.assertEqual(original['decisions'][0]['preference'], 'first')
        self.click('[data-mode="collection"]')
        with self.page.expect_download() as event:
            self.click('#exportBtn')
        data = json.loads(Path(event.value.path()).read_text())
        self.assertEqual(data['schemaVersion'], 1)
        self.assertEqual(data['pairs'], [original])
        self.page.once('dialog', lambda dialog: dialog.accept())
        self.click('[data-delete]')
        self.assertEqual(self.stored()['pairs'], [])
        upload = self.page.locator('#importFile')
        for added in (1, 0):
            upload.set_input_files({'name':'pairs.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
            expect(self.page.locator('#toast')).to_contain_text(f'Imported {added} new pairs')
            expect(self.page.get_by_text('Backup fixture', exact=True)).to_be_visible()
        self.assertEqual(self.stored()['pairs'], [original])
        upload.set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"schemaVersion":99}'})
        expect(self.page.locator('#toast')).to_contain_text('Import rejected')
        self.assertEqual(self.stored()['pairs'], [original])
        self.click('[data-copy]')
        self.assertEqual(self.page.evaluate('draft.decisions.length'), 0)
        self.assertNotEqual(self.page.evaluate('draft.id'), original['id'])
        self.assertEqual(self.page.evaluate('draft.fact'), original['fact'])
        self.click('[data-cell="0,0"]')
        self.assertEqual(self.stored()['pairs'], [original])

    def test_unreadable_storage_is_not_overwritten(self):
        self.page.evaluate('(key)=>localStorage.setItem(key,"broken-json")', KEY)
        self.page.reload()
        expect(self.page.locator('.notice.warn')).to_contain_text('Could not read browser storage')
        self.click('#generate')
        self.click('#beginVote')
        self.click('[data-vote="equal"]')
        self.assertEqual(self.page.evaluate('(key)=>localStorage.getItem(key)',KEY), 'broken-json')
        self.click('[data-mode="collection"]')
        with self.page.expect_download() as event:
            self.click('#exportBtn')
        self.assertEqual(len(json.loads(Path(event.value.path()).read_text())['pairs']), 1)

    def test_sampling_priority_and_mobile_sequence(self):
        self.page.set_viewport_size({'width':390, 'height':844})
        a = self.create(name='A')
        self.click('#newPair')
        b = self.create(name='B')
        self.click('#newPair')
        c = self.create(name='C')
        # Seed known vote counts using valid records, then reload normally.
        self.page.evaluate("""({key, id}) => {
          const obj=JSON.parse(localStorage.getItem(key));
          for (const p of obj.pairs) if(p.id!==id)
            p.decisions.push({...p.decisions[0],id:p.id+'-repeat',initial:false});
          localStorage.setItem(key,JSON.stringify(obj));
        }""", {'key':KEY,'id':b['id']})
        self.page.reload()
        self.click('[data-mode="select"]')
        self.click('#next')
        self.assertEqual(self.page.evaluate('shown.id'), b['id'])
        self.blind()
        expect(self.page.locator('.seq tbody tr:first-child td')).to_have_count(30)
        self.assertTrue(self.page.locator('.scroll').first.evaluate('(el)=>el.scrollWidth>el.clientWidth'))
        self.click('#next')
        self.assertIn(self.page.evaluate('shown.id'), [a['id'],c['id']])
        self.assertEqual(sum(len(p['decisions']) for p in self.stored()['pairs']),5)


if __name__ == '__main__':
    unittest.main()
