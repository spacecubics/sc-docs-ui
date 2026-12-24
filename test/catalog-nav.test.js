'use strict'

const assert = require('node:assert/strict')
const test = require('node:test')
const catalog = require('../src/helpers/home-catalog')

test('a language edition listed first still belongs to its base product', () => {
  const components = ['a', 'b', 'ja', 'c'].map((name) => ({ name, url: '/' + name }))
  const a = { 'lang-variations': ['ja'] }
  for (const products of [{ ja: {}, b: {}, a }, { b: {}, a, ja: {} }]) {
    const page = { origin: { descriptor: { ext: { catalog: { products } } } } }
    const result = catalog(page, components)
    assert.deepEqual(result.products.map((p) => p.editions.map((e) => e.url)), [['/b'], ['/a', '/ja'], ['/c']])
  }
})

test('empty product entries set the order and inherit component metadata', () => {
  const products = { guide: null, api: {} }
  const page = { origin: { descriptor: { ext: { catalog: { products } } } } }
  const components = ['api', 'guide'].map((name) => ({ name, title: name.toUpperCase(), url: '/' + name }))
  assert.deepEqual(catalog(page, components).products, [
    { title: 'GUIDE', editions: [{ label: 'Open', url: '/guide' }] },
    { title: 'API', editions: [{ label: 'Open', url: '/api' }] },
  ])
})

test('an empty site or the top component alone has no catalog', () => {
  assert.equal(catalog({}, {}), undefined)
  assert.equal(catalog({}, { top: { name: 'top' } }), undefined)
})

test('unconfigured components stay separate and point to the latest version', () => {
  const components = ['a', 'a-ja'].map((name) => ({
    name,
    title: name,
    versions: [{ url: '/preview', prerelease: true }],
    latest: { url: '/' + name, asciidoc: { attributes: { 'page-lang': 'ja' } } },
  }))
  const result = catalog({}, components)
  assert.equal(result.layout, 'list')
  assert.deepEqual(result.products.map((p) => p.editions), [
    [{ label: 'Open', url: '/a' }],
    [{ label: 'Open', url: '/a-ja' }],
  ])
})

test('catalog labels follow page-lang and ignore unavailable editions', () => {
  const products = { a: { 'lang-variations': ['missing', 'translated'] } }
  const page = { origin: { descriptor: { ext: { catalog: { products } } } } }
  const base = { name: 'a', url: '/a' }
  const latestVersion = { url: '/ja', asciidoc: { attributes: { 'page-lang': 'ja' } } }
  const translated = { name: 'translated', latestVersion }
  assert.deepEqual(catalog(page, [base, translated]).products[0].editions, [
    { label: 'English', url: '/a' },
    { label: 'Japanese', url: '/ja' },
  ])
  assert.equal(catalog(page, [base]).products[0].editions[0].label, 'Open')
})

test('only cards opts into the grid layout', () => {
  for (const layout of ['cards', 'list', 'guide', undefined]) {
    const page = { origin: { descriptor: { ext: { catalog: { layout } } } } }
    const result = catalog(page, [{ name: 'a', url: '/a' }])
    assert.equal(result.layout, layout === 'cards' ? 'cards' : 'list')
    assert.equal(result.cards, layout === 'cards')
  }
})
