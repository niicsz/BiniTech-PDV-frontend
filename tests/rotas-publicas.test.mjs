import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PUBLIC_PAGES } from '../src/app/core/public-pages.ts';

const rotas = readFileSync(new URL('../src/app/app.routes.ts', import.meta.url), 'utf8');
const nginx = readFileSync(new URL('../nginx/default.conf.template', import.meta.url), 'utf8');
const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

const caminhos = [...rotas.matchAll(/path: '([^']*)'/g)].map(m => m[1]);
const doCliente = new Set(nginx.match(/location ~ \^\/\(\?:([a-z|-]+)\)/)[1].split('|'));

test('toda rota do app é pré-renderizada ou servida pelo nginx com o index.csr.html', () => {
  const faltando = caminhos
    .filter(p => p !== '**' && !PUBLIC_PAGES.includes(`/${p}`))
    .map(p => p.split('/')[0])
    .filter(segmento => !doCliente.has(segmento));
  assert.deepEqual([...new Set(faltando)], []);
});

test('nenhuma página pública cai na regra do app logado', () => {
  for (const pagina of PUBLIC_PAGES) {
    assert.equal(doCliente.has(pagina.split('/')[1]), false, pagina);
  }
});

test('o sitemap lista exatamente as páginas pré-renderizadas', () => {
  const urls = [...sitemap.matchAll(/<loc>https:\/\/www\.binitechpdv\.com\.br([^<]*)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(urls.sort(), [...PUBLIC_PAGES].sort());
});

test('o build gerou o HTML de cada página pública e o index.csr.html', { skip: !existsSync(new URL('../dist/binitech-pdv-frontend/browser/index.csr.html', import.meta.url)) }, () => {
  for (const pagina of PUBLIC_PAGES) {
    const arquivo = new URL(`../dist/binitech-pdv-frontend/browser${pagina === '/' ? '' : pagina}/index.html`, import.meta.url);
    const html = readFileSync(arquivo, 'utf8');
    assert.match(html, /<h1[\s>]/, pagina);
    assert.match(html, new RegExp(`rel="canonical" href="https://www\.binitechpdv\.com\.br${pagina === '/' ? '/' : pagina}"`), pagina);
  }
});
