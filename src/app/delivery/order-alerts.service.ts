import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { printMatrix } from '../shared/receipt/matrix-receipt';
import { AlertPrefs, notificationText, parsePrefs, planAlerts, remember } from './order-alerts';
import { buildDeliveryOrderTicket } from './order-ticket';
import type { DeliveryOrder } from './delivery.service';

const PREFS_KEY = 'binitech.delivery.avisos';
const PRINTED_KEY = 'binitech.delivery.impressos';

export type NotificationState = NotificationPermission | 'unsupported';

@Injectable({ providedIn: 'root' })
export class OrderAlertsService {
  private readonly router = inject(Router);
  private readonly seen = new Set<string>();
  private received: DeliveryOrder[] = [];
  private audio: AudioContext | null = null;
  private unlockBound = false;

  readonly prefs = signal<AlertPrefs>(parsePrefs(this.read(PREFS_KEY)));
  readonly permission = signal<NotificationState>(this.currentPermission());
  readonly soundBlocked = signal(false);

  constructor() {
    this.bindUnlock();
  }

  update(change: Partial<AlertPrefs>): void {
    const next = parsePrefs(JSON.stringify({ ...this.prefs(), ...change }));
    if (next.autoPrint && !this.prefs().autoPrint) {
      this.markPrinted(this.received.map(order => order.id));
    }
    this.prefs.set(next);
    this.write(PREFS_KEY, JSON.stringify(next));
  }

  async enableNotifications(): Promise<void> {
    if (!('Notification' in globalThis)) {
      this.permission.set('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    this.permission.set(result);
    this.update({ notify: result === 'granted' });
  }

  handle(received: DeliveryOrder[], storeName: string | null): void {
    this.received = received;
    const prefs = this.prefs();
    const plan = planAlerts(received, this.seen, this.printed(), prefs);
    for (const order of received) this.seen.add(order.id);
    if (plan.ring) this.chime();
    if (plan.fresh.length > 0 && prefs.notify) this.notify(plan.fresh);
    if (plan.toPrint.length > 0) {
      for (const order of plan.toPrint) this.print(order, storeName);
      this.markPrinted(plan.toPrint.map(order => order.id));
    }
  }

  print(order: DeliveryOrder, storeName: string | null, copies = this.prefs().copies): void {
    printMatrix(buildDeliveryOrderTicket(order, storeName), `Pedido ${order.number}`, copies);
  }

  reset(): void {
    this.seen.clear();
    this.received = [];
  }

  chime(): void {
    const context = this.context();
    if (!context || context.state !== 'running') {
      this.soundBlocked.set(true);
      return;
    }
    this.soundBlocked.set(false);
    const start = context.currentTime + 0.02;
    [0, 0.32].forEach((offset, round) => {
      [880, 1318.5].forEach((frequency, index) => this.tone(context, frequency, start + offset * (round + 1) + index * 0.16));
    });
  }

  private tone(context: AudioContext, frequency: number, at: number): void {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.32);
  }

  private notify(orders: DeliveryOrder[]): void {
    if (this.currentPermission() !== 'granted') return;
    const { title, body } = notificationText(orders);
    const notice = new Notification(title, { body, tag: 'binitech-pedido-novo', requireInteraction: true });
    notice.onclick = () => {
      globalThis.focus();
      void this.router.navigate(['/delivery']);
      notice.close();
    };
  }

  private context(): AudioContext | null {
    if (this.audio) return this.audio;
    const Ctor = globalThis.AudioContext;
    if (!Ctor) return null;
    this.audio = new Ctor();
    return this.audio;
  }

  private bindUnlock(): void {
    if (this.unlockBound || typeof document === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      const context = this.context();
      if (context?.state === 'suspended') {
        void context.resume().then(() => this.soundBlocked.set(false));
      }
    };
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock);
  }

  private currentPermission(): NotificationState {
    return 'Notification' in globalThis ? Notification.permission : 'unsupported';
  }

  private printed(): string[] {
    try {
      const value: unknown = JSON.parse(this.read(PRINTED_KEY) ?? '[]');
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  private markPrinted(ids: string[]): void {
    if (ids.length > 0) this.write(PRINTED_KEY, JSON.stringify(remember(this.printed(), ids)));
  }

  private read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      return;
    }
  }
}
