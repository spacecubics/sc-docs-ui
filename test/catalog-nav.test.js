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

test('a nested link stays centered even when its offset parent is the list item', () => {
  const scrollItemToMidpoint = require('../src/js/scroll-item-to-midpoint')
  const panel = { scrollTop: 300, clientHeight: 400, getBoundingClientRect: () => ({ top: 80 }) }
  const link = { offsetTop: 0, getBoundingClientRect: () => ({ top: 80 + 900 - panel.scrollTop, height: 20 }) }
  scrollItemToMidpoint(panel, link)
  assert.equal(panel.scrollTop, 710)
  scrollItemToMidpoint(panel, link)
  assert.equal(panel.scrollTop, 710)
})

test('fragment decoding handles plain, encoded and malformed anchors', () => {
  const decodeFragment = require('../src/js/decode-fragment')
  assert.equal(decodeFragment('#plain'), 'plain')
  assert.equal(decodeFragment('#%E7%AB%A0%22'), '章"')
  assert.equal(decodeFragment('#%2520'), '%20')
  assert.equal(decodeFragment('#%E0%A4'), '%E0%A4')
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
