import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from '../../auth/services/auth.service';
import { CartItem } from '../../shared/models/cart.model';
import { PreSaleDTO } from '../../shared/models/api.models';

export interface KeptCart {
  items: CartItem[];
  preSale: PreSaleDTO | null;
}

const STORAGE_PREFIX = 'binitech.carrinho.';

@Injectable({ providedIn: 'root' })
export class CartKeeperService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly auth = inject(AuthService);

  keep(cart: KeptCart): void {
    const key = this.storageKey();
    if (!key) return;
    try {
      if (cart.items.length === 0) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(cart));
    } catch {
      console.warn('[CartKeeper] Sem espaço para guardar o carrinho');
    }
  }

  forget(): void {
    this.keep({ items: [], preSale: null });
  }

  restore(): KeptCart | null {
    const key = this.storageKey();
    if (!key) return null;
    try {
      const kept = JSON.parse(localStorage.getItem(key) ?? 'null') as KeptCart | null;
      return kept && Array.isArray(kept.items) && kept.items.length > 0 ? kept : null;
    } catch {
      return null;
    }
  }

  private storageKey(): string | null {
    const tenantId = this.auth.getTenantId();
    const userId = this.auth.getUserId();
    return this.browser && tenantId && userId ? `${STORAGE_PREFIX}${tenantId}.${userId}` : null;
  }
}
