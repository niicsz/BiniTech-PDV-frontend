import { Component, inject, NgZone, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatChipsModule } from '@angular/material/chips';
import { MatBadgeModule } from '@angular/material/badge';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { interval } from 'rxjs';
import { filter } from 'rxjs/operators';
import { AuthService } from './auth/services/auth.service';
import { ThemeService } from './shared/services/theme.service';
import { SettingsModalComponent } from './shared/components/settings-modal.component';
import { NfceQuestionComponent } from './fiscal/nfce-question.component';
import { FiscalFeatureService } from './fiscal/fiscal-feature.service';
import { PixFeatureService } from './pix/pix-feature.service';
import { DeliveryFeatureService } from './delivery/delivery-feature.service';
import { NewsService } from './help/news.service';
import { CookieConsentComponent } from './shared/components/cookie-consent.component';
import { SaleService } from './pos/services/sale.service';
import { SeoService } from './core/seo.service';
import { AnalyticsService } from './core/analytics.service';
import { localIsoDate } from './core/local-date';
import { BillingService } from './billing.service';
import { StoreService } from './stores/store.service';

@Component({
  selector: 'app-root',
  standalone: true,
  host: { '(document:click)': 'onDocumentClick($event)', '(document:keydown.escape)': 'onEscape()' },
  imports: [
    CommonModule, RouterOutlet, RouterLink, RouterLinkActive,
    MatToolbarModule, MatButtonModule, MatIconModule, MatTooltipModule, MatChipsModule,
    MatBadgeModule, MatSnackBarModule,
    SettingsModalComponent, CookieConsentComponent, NfceQuestionComponent
  ],
  template: `
    @if (authService.isLoggedIn() && !isPublicRoute()) {
      <header class="app-header">
        <div class="header-inner">
          <div class="toolbar-brand" routerLink="/pdv">
            <div class="logo-wrapper">
              <mat-icon class="logo-icon">point_of_sale</mat-icon>
            </div>
            <span class="brand-text">
              <span class="logo-text">BiniTech <span class="logo-accent">PDV</span></span>
              @if (storeService.hasSeveral() && storeService.current(); as store) {
                <span class="store-name" [title]="store.name">{{ store.name }}</span>
              }
            </span>
          </div>

          <button type="button" class="menu-toggle" aria-controls="menu-principal" [attr.aria-expanded]="menuOpen()"
                  [attr.aria-label]="menuOpen() ? 'Fechar menu' : 'Abrir menu'" (click)="menuOpen.set(!menuOpen())"
                  [matBadge]="!menuOpen() && deliveryFeature.newOrders() > 0 ? deliveryFeature.newOrders() : null"
                  matBadgeColor="warn" matBadgeSize="small">
            <mat-icon aria-hidden="true">{{ menuOpen() ? 'close' : 'menu' }}</mat-icon>
          </button>

          <div class="header-menu" id="menu-principal" [class.open]="menuOpen()">
            <div class="nav-divider"></div>

            <nav class="nav-links" aria-label="Menu principal">
              <a routerLink="/pdv" routerLinkActive="active-link" class="nav-item">
                <mat-icon>storefront</mat-icon>
                <span>Frente de Caixa</span>
              </a>
              <a routerLink="/comandas" routerLinkActive="active-link" class="nav-item">
                <mat-icon>confirmation_number</mat-icon>
                <span>Comandas</span>
              </a>
              <a routerLink="/products" routerLinkActive="active-link" class="nav-item">
                <mat-icon>inventory_2</mat-icon>
                <span>Produtos</span>
              </a>
              <a routerLink="/sales-report" routerLinkActive="active-link" class="nav-item">
                <mat-icon>bar_chart</mat-icon>
                <span>Relatórios</span>
              </a>
              <a routerLink="/debtors" routerLinkActive="active-link" class="nav-item debtors-nav"
                 [matBadge]="debtorsCount > 0 ? debtorsCount : null"
                 matBadgeColor="warn" matBadgeSize="small" matBadgeOverlap="false">
                <mat-icon>account_balance_wallet</mat-icon>
                <span>Devedores</span>
              </a>
              @if (authService.canManageTenantUsers()) {
                <a routerLink="/users" routerLinkActive="active-link" class="nav-item">
                  <mat-icon>manage_accounts</mat-icon>
                  <span>Usuários</span>
                </a>
              }
              @if (deliveryFeature.featureAvailable() && !authService.isSuperAdmin()) {
                <a routerLink="/delivery" routerLinkActive="active-link" class="nav-item"
                   [matBadge]="deliveryFeature.newOrders() > 0 ? deliveryFeature.newOrders() : null"
                   matBadgeColor="warn" matBadgeSize="small" matBadgeOverlap="false">
                  <mat-icon>delivery_dining</mat-icon>
                  <span>Delivery</span>
                </a>
              }
              @if (authService.canManageTenantUsers() && fiscalFeature.enabled()) {
                <a routerLink="/fiscal" routerLinkActive="active-link" class="nav-item">
                  <mat-icon>receipt_long</mat-icon>
                  <span>Nota Fiscal</span>
                </a>
              }
              @if (!authService.isSuperAdmin()) {
                <a routerLink="/billing" routerLinkActive="active-link" class="nav-item">
                  <mat-icon>credit_card</mat-icon>
                  <span>Assinatura</span>
                </a>
              }
              @if (authService.isSuperAdmin()) {
                <a routerLink="/admin" class="nav-item nav-item-admin">
                  <mat-icon>admin_panel_settings</mat-icon>
                  <span>Admin</span>
                </a>
              }
            </nav>

            <span class="spacer"></span>

            <div class="toolbar-actions">
              <button mat-icon-button matTooltip="Alternar Tema" aria-label="Alternar tema" (click)="themeService.toggleTheme()" class="action-btn">
                <mat-icon>{{ themeService.isDarkMode() ? 'light_mode' : 'dark_mode' }}</mat-icon>
                <span class="action-label">{{ themeService.isDarkMode() ? 'Tema claro' : 'Tema escuro' }}</span>
              </button>
              @if (authService.canManageTenantUsers()) {
                <button mat-icon-button matTooltip="Lojas" aria-label="Lojas" routerLink="/lojas" class="action-btn">
                  <mat-icon>add_business</mat-icon>
                  <span class="action-label">Lojas</span>
                </button>
              }
              @if (!authService.isSuperAdmin()) {
                <button mat-icon-button matTooltip="Alterar senha" aria-label="Alterar senha" routerLink="/change-password" class="action-btn">
                  <mat-icon>vpn_key</mat-icon>
                  <span class="action-label">Alterar senha</span>
                </button>
              }
              <button mat-icon-button matTooltip="Verificação em duas etapas" aria-label="Verificação em duas etapas" routerLink="/security" class="action-btn">
                <mat-icon>shield</mat-icon>
                <span class="action-label">Verificação em duas etapas</span>
              </button>
              <button mat-icon-button matTooltip="Ajuda e novidades" aria-label="Ajuda e novidades" [routerLink]="newsService.showDot() ? '/novidades' : '/ajuda'" class="action-btn help-btn">
                <mat-icon>help_outline</mat-icon>
                @if (newsService.showDot()) { <span class="news-dot" aria-label="Tem novidade"></span> }
                <span class="action-label">Ajuda e novidades</span>
              </button>
              <button mat-icon-button matTooltip="Configurações" aria-label="Configurações" (click)="showSettings = true" class="action-btn">
                <mat-icon>settings</mat-icon>
                <span class="action-label">Configurações</span>
              </button>

              <div class="user-chip">
                <div class="user-avatar-wrapper">
                  <mat-icon class="user-avatar">person</mat-icon>
                </div>
                <div class="user-details">
                  <span class="user-name" [title]="authService.getUsername()">{{ authService.getUsername() }}</span>
                  <span class="user-role">{{ authService.getRole() }}</span>
                </div>
              </div>

              <button mat-icon-button matTooltip="Sair" aria-label="Sair" (click)="onLogout()" class="logout-btn">
                <mat-icon>logout</mat-icon>
                <span class="action-label">Sair</span>
              </button>
            </div>
          </div>
        </div>
      </header>
      @if (menuOpen()) { <div class="menu-backdrop"></div> }
    }

    <main [class.app-main]="authService.isLoggedIn() && !isPublicRoute()">
      <router-outlet></router-outlet>
    </main>

    <app-cookie-consent />

    @if (!isStorefront()) {
    <a
      class="help-chat"
      [class.help-chat-pdv]="isPdvRoute()"
      href="https://wa.me/5511921829979?text=Ol%C3%A1%2C%20preciso%20de%20ajuda%20com%20o%20BiniTech%20PDV."
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Precisa de ajuda? Falar pelo WhatsApp">
      <mat-icon aria-hidden="true">chat</mat-icon>
      <span>Precisa de ajuda?</span>
    </a>
    }

    @if (showNfceQuestion()) {
      <app-nfce-question></app-nfce-question>
    }
    @if (showSettings) {
      <app-settings-modal (close)="showSettings = false"></app-settings-modal>
    }
  `,
  styles: [`
    .app-header {
      position: sticky;
      top: 0;
      z-index: 100;
      background: var(--header-bg);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    .header-inner {
      display: flex;
      align-items: center;
      height: 56px;
      padding: 0 20px;
      max-width: 1840px;
      margin: 0 auto;
    }


    .toolbar-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
      flex-shrink: 0;
      text-decoration: none;
    }
    .logo-wrapper {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      border-radius: var(--radius);
      background: var(--primary);
      border: 1.5px solid rgba(0, 0, 0, 0.35);
      box-shadow: 2px 2px 0 rgba(0, 0, 0, 0.4);
    }
    .logo-icon {
      font-size: 20px;
      height: 20px;
      width: 20px;
      color: #fff;
    }
    .logo-text {
      font-family: var(--font-display);
      font-size: 19px;
      font-weight: 800;
      color: var(--header-text);
      white-space: nowrap;
      letter-spacing: -0.4px;
    }
    .brand-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .store-name {
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 11.5px;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.75);
    }
    .logo-accent {
      font-weight: 800;
      color: var(--primary-light);
    }

    .header-menu {
      display: contents;
    }
    .menu-toggle,
    .action-label,
    .menu-backdrop {
      display: none;
    }

    .nav-divider {
      width: 1px;
      height: 24px;
      background: rgba(255, 255, 255, 0.12);
      margin: 0 20px;
      flex-shrink: 0;
    }

    .nav-links {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      height: 100%;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .nav-item {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 8px 14px;
      color: rgba(255, 255, 255, 0.55);
      font-weight: 500;
      font-size: 13px;
      letter-spacing: 0.1px;
      text-decoration: none;
      border-radius: 8px;
      transition: color 0.2s, background 0.2s;
      white-space: nowrap;
    }
    .nav-item mat-icon {
      font-size: 19px;
      height: 19px;
      width: 19px;
      transition: color 0.2s;
    }
    .nav-item:hover {
      color: rgba(255, 255, 255, 0.9);
      background: rgba(255, 255, 255, 0.07);
    }
    .nav-item.active-link {
      color: #fff;
      background: rgba(255, 255, 255, 0.12);
    }
    .nav-item.active-link::after {
      content: '';
      position: absolute;
      bottom: -1px;
      left: 50%;
      transform: translateX(-50%);
      width: 0;
      height: 0;
    }
    .nav-item.active-link::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 8px;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
      pointer-events: none;
    }
    .nav-item.active-link mat-icon {
      color: var(--primary-light);
    }
    .nav-item-admin {
      color: var(--accent) !important;
    }
    .nav-item-admin mat-icon { color: var(--accent) !important; }
    .nav-item-admin:hover { background: rgba(200, 136, 31, 0.14) !important; }

    .spacer {
      flex: 1;
    }

    .toolbar-actions {
      display: flex;
      align-items: center;
      flex-shrink: 0;
      gap: 2px;
    }
    .help-btn { position: relative; }
    .news-dot { position: absolute; top: 6px; right: 6px; width: 8px; height: 8px; border-radius: 50%; background: var(--danger); box-shadow: 0 0 0 2px var(--surface); }
    .action-btn {
      color: rgba(255, 255, 255, 0.55) !important;
      transition: color 0.2s, background 0.2s;
    }
    .action-btn:hover {
      color: #fff !important;
      background: rgba(255, 255, 255, 0.07);
    }

    .user-chip {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 5px 14px 5px 5px;
      margin: 0 6px;
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 100px;
      transition: background 0.2s;
    }
    .user-chip:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    .user-avatar-wrapper {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: linear-gradient(135deg, rgba(255,255,255,0.15), rgba(255,255,255,0.05));
    }
    .user-avatar {
      font-size: 18px;
      height: 18px;
      width: 18px;
      color: rgba(255, 255, 255, 0.85);
    }
    .user-details {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
    }
    .user-name {
      max-width: 130px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 12.5px;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.92);
    }
    .user-role {
      font-family: var(--font-mono);
      font-size: 9.5px;
      color: rgba(255, 255, 255, 0.45);
      text-transform: uppercase;
      letter-spacing: 0.8px;
      font-weight: 500;
    }

    .logout-btn {
      color: rgba(255, 255, 255, 0.45) !important;
      transition: color 0.2s !important;
    }
    .logout-btn:hover {
      color: var(--primary-light) !important;
      background: rgba(212, 57, 26, 0.14);
    }

    .app-main {
      padding: 24px;
      max-width: 1440px;
      margin: 0 auto;
      width: 100%;
    }

    @media (max-width: 1800px) {
      .header-inner {
        padding: 0 16px;
      }
      .nav-divider {
        margin: 0 14px;
      }
      .nav-item {
        padding: 7px 10px;
        font-size: 12.5px;
        gap: 5px;
      }
      .nav-item mat-icon {
        font-size: 18px;
        height: 18px;
        width: 18px;
      }
      .user-chip {
        gap: 7px;
        padding: 4px 10px 4px 4px;
        margin: 0 4px;
      }
      .user-name {
        font-size: 12px;
      }
    }

    @media (max-width: 1600px) {
      .user-details {
        display: none;
      }
      .user-chip {
        padding: 4px;
        margin: 0 2px;
      }
    }

    @media (max-width: 1480px) {
      .nav-divider {
        width: 0;
        margin: 0 8px;
      }
      .nav-links {
        gap: 1px;
      }
      .nav-item {
        padding: 6px 7px;
        font-size: 12px;
        gap: 4px;
      }
      .nav-item mat-icon {
        font-size: 17px;
        height: 17px;
        width: 17px;
      }
      .logo-text {
        font-size: 15px;
      }
      .action-btn,
      .logout-btn {
        --mat-icon-button-state-layer-size: 36px;
        width: 36px;
        height: 36px;
        padding: 6px;
      }
    }

    @media (max-width: 1366px) {
      .app-main {
        padding: 16px;
      }
    }

    @media (max-width: 1330px) {
      .nav-item mat-icon {
        display: none;
      }
    }

    @media (max-width: 1280px) {
      .app-main {
        padding: 12px;
      }
    }

    @media (max-width: 1150px) {
      .nav-item {
        padding: 5px 7px;
        font-size: 11.5px;
      }
      .nav-item span {
        display: none;
      }
      .nav-item mat-icon {
        display: inline-block;
        font-size: 20px;
        height: 20px;
        width: 20px;
      }
    }

    @media (max-width: 1024px) {
      .header-inner {
        padding: 0 12px;
        height: 48px;
      }
      .logo-wrapper {
        width: 30px;
        height: 30px;
        border-radius: 8px;
      }
      .logo-text {
        font-size: 14px;
      }
      .app-main {
        padding: 10px;
      }
    }

    @media (min-width: 701px) and (max-width: 860px) {
      .logo-text {
        display: none;
      }
      .store-name {
        max-width: 80px;
      }
      .nav-item {
        padding: 5px 4px;
      }
    }

    @media (max-width: 700px) {
      .header-inner {
        height: 52px;
        padding: 0 10px;
      }
      .menu-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        border: 0;
        border-radius: 8px;
        background: none;
        color: var(--header-text);
        cursor: pointer;
      }
      .menu-toggle:focus-visible {
        outline: 2px solid var(--primary-light);
      }
      .menu-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 99;
        background: rgba(0, 0, 0, 0.5);
      }
      .header-menu {
        display: none;
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        flex-direction: column;
        max-height: calc(100vh - 52px);
        max-height: calc(100dvh - 52px);
        padding: 8px 10px 14px;
        overflow-y: auto;
        background: var(--header-bg);
        box-shadow: 0 12px 24px rgba(0, 0, 0, 0.35);
      }
      .header-menu.open {
        display: flex;
      }
      .nav-divider,
      .spacer,
      .user-chip {
        display: none;
      }
      .toolbar-brand {
        flex: 1;
        min-width: 0;
      }
      .store-name {
        max-width: 100%;
      }
      .nav-links,
      .toolbar-actions {
        flex-direction: column;
        align-items: stretch;
        height: auto;
        gap: 2px;
        overflow: visible;
      }
      .toolbar-actions {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
      }
      .nav-item,
      .action-btn,
      .logout-btn {
        --mat-icon-button-container-shape: 8px;
        display: flex;
        align-items: center;
        justify-content: flex-start;
        gap: 12px;
        width: 100%;
        height: 46px;
        padding: 0 12px;
        font-size: 15px;
        color: rgba(255, 255, 255, 0.85) !important;
      }
      .nav-item span,
      .action-label {
        display: inline;
      }
      .nav-item mat-icon {
        font-size: 22px;
        height: 22px;
        width: 22px;
      }
    }
    .help-chat {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 1000;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      min-height: 48px;
      padding: 0 18px;
      border: 1px solid rgba(255, 255, 255, 0.28);
      border-radius: 999px;
      background: #25d366;
      box-shadow: 0 8px 24px rgba(11, 116, 55, 0.34);
      color: #fff;
      font-size: 14px;
      font-weight: 700;
      text-decoration: none;
      transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
    }
    .help-chat mat-icon {
      width: 21px;
      height: 21px;
      font-size: 21px;
    }
    .help-chat:hover {
      background: #1ebe5d;
      box-shadow: 0 12px 30px rgba(11, 116, 55, 0.42);
      transform: translateY(-2px);
    }
    .help-chat:focus-visible {
      outline: 3px solid var(--primary-light);
      outline-offset: 3px;
    }

    @media (max-width: 600px) {
      .help-chat {
        right: 16px;
        bottom: 16px;
        width: 52px;
        min-height: 52px;
        padding: 0;
        justify-content: center;
      }
      .help-chat span {
        display: none;
      }
    }

    @media (max-width: 700px) {
      .help-chat-pdv {
        display: none;
      }
    }
  `]
})
export class AppComponent implements OnInit {
  title = 'BiniTech PDV';
  authService = inject(AuthService);
  themeService = inject(ThemeService);
  private router = inject(Router);
  private saleService = inject(SaleService);
  private billingService = inject(BillingService);
  private snackBar = inject(MatSnackBar);
  private seoService = inject(SeoService);
  private analytics = inject(AnalyticsService);
  readonly fiscalFeature = inject(FiscalFeatureService);
  readonly deliveryFeature = inject(DeliveryFeatureService);
  readonly newsService = inject(NewsService);
  readonly storeService = inject(StoreService);
  private readonly pixFeature = inject(PixFeatureService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly zone = inject(NgZone);

  showSettings = false;
  debtorsCount = 0;
  readonly menuOpen = signal(false);

  onDocumentClick(event: MouseEvent): void {
    const target = event.target;
    if (this.menuOpen() && !(target instanceof Element && target.closest('.menu-toggle'))) this.menuOpen.set(false);
  }

  onEscape(): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    document.querySelector<HTMLElement>('.menu-toggle')?.focus();
  }

  ngOnInit(): void {
    this.seoService.init();
    if (!isPlatformBrowser(this.platformId)) return;
    this.analytics.init();
    this.loadDebtorsCount();
    this.saleService.debtsChanged.subscribe(() => this.loadDebtorsCount());
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      this.welcomeIfNew();
      if (this.authService.isLoggedIn()) {
        this.loadDebtorsCount();
        this.loadFiscalFeature();
        this.nudgeFirstSale();
      }
    });
    this.loadFiscalFeature();
    this.watchSession();
    window.addEventListener('storage', event => {
      if (event.key === 'tenantId' && event.oldValue && event.newValue) window.location.reload();
    });
  }

  private watchSession(): void {
    const check = () => {
      if (!this.authService.isLoggedIn() || this.isPublicRoute() || document.visibilityState !== 'visible') return;
      this.authService.checkSession().subscribe({ error: () => {} });
    };
    this.zone.runOutsideAngular(() => interval(30000).subscribe(() => this.zone.run(check)));
    document.addEventListener('visibilitychange', check);
  }

  private welcomeIfNew(): void {
    if (!this.router.url.startsWith('/pdv') || !this.router.url.includes('bemvindo=1')) return;
    this.router.navigate(['/pdv'], { replaceUrl: true });
    this.snackBar
      .open('Conta criada! Seu teste grátis de 7 dias começou. Comece cadastrando seus produtos.', 'Cadastrar produtos', {
        duration: 12000,
        horizontalPosition: 'center',
        verticalPosition: 'top',
      })
      .onAction()
      .subscribe(() => this.router.navigate(['/products']));
  }

  private nudgeFirstSale(): void {
    if (
      !this.authService.canManageTenantUsers() ||
      this.authService.isSuperAdmin() ||
      this.isPublicRoute() ||
      this.router.url.includes('bemvindo=1')
    ) {
      return;
    }
    const storageKey = 'pdv_first_sale_nudge_date';
    const today = localIsoDate();
    try {
      if (localStorage.getItem(storageKey) === today) return;
      localStorage.setItem(storageKey, today);
    } catch {
      return;
    }
    this.billingService.getPlan().subscribe({
      next: (plan) => {
        if (!plan.trialEndsAt || plan.paid || plan.trialEndsAt < today) return;
        const start = new Date(`${plan.trialEndsAt}T12:00:00`);
        start.setDate(start.getDate() - 7);
        const startDate = localIsoDate(start);
        if (startDate >= today) return;
        this.saleService.listByPeriod(startDate, today).subscribe({
          next: (sales) => {
            if (sales.length > 0) return;
            this.snackBar
              .open(
                'Sua loja ainda não fez nenhuma venda no teste. Cadastre um produto e faça a primeira venda no caixa.',
                'Cadastrar produto',
                { duration: 12000, horizontalPosition: 'center', verticalPosition: 'top' },
              )
              .onAction()
              .subscribe(() => this.router.navigate(['/products']));
          },
          error: () => {},
        });
      },
      error: () => {},
    });
  }

  private loadFiscalFeature(): void {
    if (!this.authService.isLoggedIn() || this.authService.isSuperAdmin() || this.isPublicRoute()) return;
    this.fiscalFeature.ensureLoaded().subscribe();
    this.deliveryFeature.ensureLoaded().subscribe();
    this.newsService.load();
    if (this.authService.canManageTenantUsers()) this.storeService.ensureLoaded().subscribe({ error: () => {} });
  }

  showNfceQuestion(): boolean {
    return this.authService.isLoggedIn()
      && !this.isPublicRoute()
      && this.authService.canManageTenantUsers()
      && !this.authService.isSuperAdmin()
      && this.fiscalFeature.needsDecision();
  }

  private loadDebtorsCount(): void {
    if (!this.authService.isLoggedIn() || this.isPublicRoute()) return;
    this.saleService.listDebtors().subscribe({
      next: (debtors) => {
        this.debtorsCount = debtors.length;
        this.checkDailyReminder(debtors.length);
      },
      error: () => {}
    });
  }

  private checkDailyReminder(count: number): void {
    if (count === 0) return;
    const storageKey = 'pdv_debtor_reminder_date';
    const today = localIsoDate();
    const lastReminder = localStorage.getItem(storageKey);

    if (lastReminder !== today) {
      localStorage.setItem(storageKey, today);
      this.snackBar.open(
        `⚠️ Você tem ${count} venda(s) no crediário pendente(s) de cobrança!`,
        'Ver Devedores',
        { duration: 8000, horizontalPosition: 'right', verticalPosition: 'top' }
      ).onAction().subscribe(() => {
        this.router.navigate(['/debtors']);
      });
    }
  }

  isPublicRoute(): boolean {
    const url = this.router.url.split('?')[0];
    return url === '/login' || url === '/' || url.startsWith('/signup')
      || url === '/forgot-password' || url === '/reset-password'
      || url === '/termos' || url === '/privacidade' || url === '/sobre-nos' || url === '/admin' || url === '/escolher-loja'
      || this.isStorefront();
  }

  isPdvRoute(): boolean {
    return this.router.url.split('?')[0] === '/pdv';
  }

  isStorefront(): boolean {
    return this.router.url.startsWith('/pedir/');
  }

  isLoginRoute(): boolean {
    return this.isPublicRoute();
  }

  onLogout(): void {
    this.newsService.reset();
    this.fiscalFeature.reset();
    this.deliveryFeature.reset();
    this.pixFeature.reset();
    this.storeService.reset();
    this.authService.logout();
  }
}
