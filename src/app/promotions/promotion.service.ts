import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Promotion } from '../shared/utils/promotions';

export type SavePromotionRequest = Omit<Promotion, 'id' | 'createdAt'>;

const REFRESH_MS = 5 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class PromotionService {
  private readonly http = inject(HttpClient);
  private loadedAt = 0;

  readonly promotions = signal<Promotion[]>([]);

  list(): Observable<Promotion[]> {
    return this.http.get<Promotion[]>('/api/promotions').pipe(
      tap(list => {
        this.promotions.set(list);
        this.loadedAt = Date.now();
      })
    );
  }

  refreshIfStale(): void {
    if (Date.now() - this.loadedAt < REFRESH_MS) return;
    this.loadedAt = Date.now();
    this.list().subscribe({ error: () => (this.loadedAt = 0) });
  }

  create(request: SavePromotionRequest): Observable<Promotion> {
    return this.http.post<Promotion>('/api/promotions', request).pipe(tap(() => (this.loadedAt = 0)));
  }

  update(id: string, request: SavePromotionRequest): Observable<Promotion> {
    return this.http
      .put<Promotion>(`/api/promotions/${encodeURIComponent(id)}`, request)
      .pipe(tap(() => (this.loadedAt = 0)));
  }
}
