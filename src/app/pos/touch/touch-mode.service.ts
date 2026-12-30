import { Injectable, inject, signal } from '@angular/core';
import { AnalyticsService } from '../../core/analytics.service';

const STORAGE_KEY = 'binitech.pos.touch';

@Injectable({ providedIn: 'root' })
export class TouchModeService {
  private readonly analytics = inject(AnalyticsService);
  private readonly state = signal(this.read());
  readonly on = this.state.asReadonly();

  set(on: boolean): void {
    this.state.set(on);
    this.analytics.track('pos_touch_mode', { on });
    try {
      localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
    } catch {
      return;
    }
  }

  private read(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }
}
