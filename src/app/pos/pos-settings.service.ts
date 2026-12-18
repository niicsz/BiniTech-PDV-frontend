import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { DEFAULT_POS_SETTINGS, PosSettings, normalizeSettings } from './pos-settings';

const CACHE_KEY = 'binitech.pos.preferencias';

@Injectable({ providedIn: 'root' })
export class PosSettingsService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/pos/settings';

  readonly settings = signal<PosSettings>(this.cached());

  load(): void {
    this.http.get<PosSettings>(this.url).subscribe({
      next: settings => this.apply(settings),
      error: () => undefined,
    });
  }

  save(settings: PosSettings): Observable<PosSettings> {
    return this.http.put<PosSettings>(this.url, settings).pipe(tap(saved => this.apply(saved)));
  }

  private apply(raw: unknown): void {
    const settings = normalizeSettings(raw);
    this.settings.set(settings);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(settings));
    } catch {
      return;
    }
  }

  private cached(): PosSettings {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? normalizeSettings(JSON.parse(raw)) : DEFAULT_POS_SETTINGS;
    } catch {
      return DEFAULT_POS_SETTINGS;
    }
  }
}
