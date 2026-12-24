'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const buildPages = require('../gulp.d/tasks/build-preview-pages')

test('preview headers share the brand and only relocate document controls', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ui-preview-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  await buildPages('src', 'preview-src', dir)()
  for (const name of ['index', 'home', '404']) {
    const html = await fs.readFile(path.join(dir, name + '.html'), 'utf8')
    assert.equal(html.match(/class="header-brand"/g)?.length, 1)
    assert.match(html, /class="header-brand" href="[^"]+"/)
    const targets = Array.from(html.matchAll(/data-mobile-target="([^"]+)"/g), (match) => match[1])
    if (name === 'index') {
      assert.ok(targets.includes('nav-mobile-icons'))
      assert.ok(targets.includes('nav-mobile-controls'))
      for (const target of targets) assert.ok(html.includes('id="' + target + '"'))
    } else {
      assert.deepEqual(targets, [])
    }
  }
})
