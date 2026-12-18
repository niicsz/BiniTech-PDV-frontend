import assert from 'node:assert/strict';
import { test } from 'node:test';
import content from '../src/app/help/help-content.json' with { type: 'json' };
import { formatNewsDate, hasUnseen, isNew, latestNewsDate, searchArticles } from '../src/app/help/help-rules.ts';

const NEWS = content.news;
const ARTICLES = content.articles;

test('as novidades têm data válida, id único e vêm da mais nova para a mais antiga', () => {
  assert.ok(NEWS.every(n => /^\d{4}-\d{2}-\d{2}$/.test(n.date) && !Number.isNaN(Date.parse(n.date))));
  assert.equal(new Set(NEWS.map(n => n.id)).size, NEWS.length);
  assert.deepEqual(NEWS.map(n => n.date), [...NEWS.map(n => n.date)].sort().reverse());
  assert.equal(new Set(ARTICLES.map(a => a.id)).size, ARTICLES.length);
  assert.ok([...NEWS.map(n => n.link), ...ARTICLES.map(a => a.link)].filter(Boolean).every(l => l.route.startsWith('/')));
});

test('o ponto de novidade aparece até o usuário ver a mais recente', () => {
  const news = [{ id: 'b', date: '2026-12-17' }, { id: 'a', date: '2026-12-10' }];
  assert.equal(latestNewsDate(news), '2026-12-17');
  assert.equal(latestNewsDate([]), null);
  assert.equal(hasUnseen(news, null), true);
  assert.equal(hasUnseen(news, '2026-12-16'), true);
  assert.equal(hasUnseen(news, '2026-12-17'), false);
  assert.equal(hasUnseen([], null), false);
  assert.deepEqual(news.map(n => isNew(n, '2026-12-12')), [true, false]);
});

test('a busca da ajuda ignora acento e maiúscula e exige todas as palavras', () => {
  const ids = term => searchArticles(ARTICLES, term).map(a => a.id);
  assert.ok(ids('crediario').includes('fiado'));
  assert.ok(ids('NOTA fiscal').includes('nfce'));
  assert.deepEqual(ids('planilha excel'), ['produtos']);
  assert.deepEqual(ids('palavra que não existe'), []);
  assert.equal(searchArticles(ARTICLES, '   ').length, ARTICLES.length);
  assert.equal(formatNewsDate('2026-12-07'), '07/12/2026');
});
