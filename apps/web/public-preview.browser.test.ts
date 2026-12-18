import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { chromium } from 'playwright';

test('C10 browser bundle filters offline at mobile and desktop widths without data or admission requests', async t => {
  const bundle = await build({
    entryPoints: ['public-preview.ts'], platform: 'browser', bundle: true,
    write: false, globalName: 'preview', metafile: true,
  });
  assert.deepEqual(Object.keys(bundle.metafile.inputs).sort(), [
    '../../packages/ui/src/contracts/themeExamples.ts',
    '../../packages/ui/src/contracts/themes.ts',
    'public-preview.ts',
  ].sort());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const requests: string[] = [], errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    // Serve only the local test shell. Abort and count every attempted request.
    await page.route('**/*', async route => {
      if (route.request().url() === 'https://preview.example/' && route.request().resourceType() === 'document' && route.request().method() === 'GET') {
        return route.fulfill({ contentType: 'text/html', body:
          '<label>Keyword <input></label><button>Handmade</button><button>Clear</button><ul></ul>' });
      }
      requests.push(route.request().url());
      await route.abort();
    });
    await page.goto('https://preview.example/');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.addScriptTag({ content: `
      const c = preview.createPublicPreviewController();
      const [input, handmade, clear, list] = document.querySelectorAll('input,button,ul');
      const render = () => list.replaceChildren(...c.results().map(card => {
        const li = document.createElement('li');
        li.textContent = card.title + ' — ' + card.previewBadgeLabel;
        return li;
      }));
      input.oninput = () => { c.act({type:'filter-themes',category:c.view().activeCategory,query:input.value}); render(); };
      handmade.onclick = () => { c.act({type:'filter-themes',category:'handmade',query:input.value}); render(); };
      clear.onclick = () => { c.act({type:'reset-theme-filters'}); input.value=''; render(); };
      render();
    ` });
    assert.equal(await page.getByRole('listitem').count(), 3);
    await page.getByRole('button', { name: 'Handmade' }).press('Enter');
    assert.equal(await page.getByRole('listitem').count(), 1);
    assert.match(await page.getByRole('listitem').innerText(), /Handmade Post.*Not joinable/);
    await page.getByRole('textbox', { name: 'Keyword' }).fill('RISOGRAPH');
    assert.equal(await page.getByRole('listitem').count(), 0);
    await page.getByRole('button', { name: 'Clear' }).press('Enter');
    assert.equal(await page.getByRole('listitem').count(), 3);
    assert.equal(await page.getByRole('textbox', { name: 'Keyword' }).inputValue(), '');
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
    await page.close();
  }
});
