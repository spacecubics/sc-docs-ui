'use strict'

const assert = require('node:assert/strict')
const test = require('node:test')
const repositoryUrl = require('../src/helpers/repository-url')

const repo = 'https://github.com/example/docs'

test('GitHub clone and edit URLs link to the repository root', () => {
  for (const url of [repo + '.git', 'git@github.com:example/docs.git', 'ssh://git@github.com/example/docs.git']) {
    assert.equal(repositoryUrl({ origin: { url } }), repo)
  }
  assert.equal(repositoryUrl({ editUrl: repo + '/edit/main/index.adoc' }), repo)
})

test('private and non-GitHub origins do not produce a GitHub link', () => {
  assert.equal(repositoryUrl({ origin: { private: true, webUrl: repo }, editUrl: repo }), undefined)
  assert.equal(repositoryUrl({ origin: { url: 'https://example.com/docs' } }), undefined)
})

test('generated pages use the first public GitHub origin', () => {
  const origins = new Set([{ private: true, url: repo + '-private' }, { webUrl: repo }])
  assert.equal(repositoryUrl({ componentVersion: { origins } }), repo)
})
