import type { HelpArticle, NewsEntry } from './help-content';

export function latestNewsDate(news: NewsEntry[]): string | null {
  return news.reduce<string | null>((latest, entry) => (latest === null || entry.date > latest ? entry.date : latest), null);
}

export function hasUnseen(news: NewsEntry[], seenUpTo: string | null | undefined): boolean {
  const latest = latestNewsDate(news);
  return latest !== null && (!seenUpTo || latest > seenUpTo);
}

export function isNew(entry: NewsEntry, seenUpTo: string | null | undefined): boolean {
  return !seenUpTo || entry.date > seenUpTo;
}

function folded(text: string): string {
  return text.normalize('NFD').replaceAll(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function searchArticles(articles: HelpArticle[], term: string): HelpArticle[] {
  const words = folded(term).split(/\s+/).filter(Boolean);
  if (words.length === 0) return articles;
  return articles.filter(article => {
    const text = folded([article.title, article.keywords, ...article.steps].join(' '));
    return words.every(word => text.includes(word));
  });
}

export function formatNewsDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}
