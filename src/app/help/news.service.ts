import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { NEWS } from './help-content';
import { hasUnseen, latestNewsDate } from './help-rules';

@Injectable({ providedIn: 'root' })
export class NewsService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/news/seen';
  private loaded = false;

  readonly ready = signal(false);
  readonly seenUpTo = signal<string | null>(null);
  readonly showDot = computed(() => this.ready() && hasUnseen(NEWS, this.seenUpTo()));

  load(): void {
    if (this.loaded) return;
    this.http.get<{ seenUpTo?: string | null }>(this.url).subscribe({
      next: result => {
        this.loaded = true;
        this.seenUpTo.set(result?.seenUpTo ?? null);
        this.ready.set(true);
      },
      error: () => undefined,
    });
  }

  markSeen(): void {
    if (!this.ready()) return;
    const latest = latestNewsDate(NEWS);
    if (!latest || (this.seenUpTo() ?? '') >= latest) return;
    this.seenUpTo.set(latest);
    this.http.put<{ seenUpTo?: string | null }>(this.url, { seenUpTo: latest }).subscribe({
      next: result => this.seenUpTo.set(result?.seenUpTo ?? latest),
      error: () => undefined,
    });
  }

  reset(): void {
    this.loaded = false;
    this.ready.set(false);
    this.seenUpTo.set(null);
  }
}
