import content from './help-content.json';

export interface HelpLink {
  label: string;
  route: string;
  adminOnly?: boolean;
}

export interface NewsEntry {
  id: string;
  date: string;
  title: string;
  text: string;
  link?: HelpLink;
}

export interface HelpArticle {
  id: string;
  title: string;
  keywords: string;
  steps: string[];
  link?: HelpLink;
}

export const NEWS: NewsEntry[] = content.news;

export const ARTICLES: HelpArticle[] = content.articles;
