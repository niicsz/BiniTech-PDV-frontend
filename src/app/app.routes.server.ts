import { RenderMode, ServerRoute } from '@angular/ssr';
import { PUBLIC_PAGES } from './core/public-pages';

export const serverRoutes: ServerRoute[] = [
  ...PUBLIC_PAGES.map(path => ({ path: path.replace(/^\//, ''), renderMode: RenderMode.Prerender as const })),
  { path: '**', renderMode: RenderMode.Client }
];
