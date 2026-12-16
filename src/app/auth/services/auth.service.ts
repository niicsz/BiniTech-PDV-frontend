import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, BehaviorSubject } from 'rxjs';
import {
  AuthResponse,
  LoginRequest,
  RefreshTokenRequest,
  RegisterRequest,
  TwoFactorRecoveryCodes,
  TwoFactorSetup,
  TwoFactorStatus
} from '../../shared/models/api.models';

@Injectable({ providedIn: 'root' })
export class AuthService {

  private readonly authUrl = '/api/auth';
  private readonly storage: Storage | null = isPlatformBrowser(inject(PLATFORM_ID)) ? localStorage : null;
  private loggedIn$ = new BehaviorSubject<boolean>(this.hasToken());

  constructor(private http: HttpClient, private router: Router) {}

  login(username: string, password: string, tenantId?: string): Observable<AuthResponse> {
    console.info('[AuthService] Realizando login para o usuário:', username);
    const body: LoginRequest = { username, password, ...(tenantId ? { tenantId } : {}) };
    return this.http.post<AuthResponse>(`${this.authUrl}/login`, body).pipe(
      tap(res => {
        if (res.twoFactorRequired) {
          console.info('[AuthService] Login aguardando código de verificação');
          return;
        }
        this.storeAuth(res);
        console.info('[AuthService] Login realizado com sucesso:', res.username, 'role:', res.role);
      })
    );
  }

  completeTwoFactorLogin(challengeToken: string, code: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authUrl}/login/two-factor`, { challengeToken, code }).pipe(
      tap(res => {
        this.storeAuth(res);
        console.info('[AuthService] Login com verificação em duas etapas concluído:', res.username);
      })
    );
  }

  twoFactorStatus(): Observable<TwoFactorStatus> {
    return this.http.get<TwoFactorStatus>(`${this.authUrl}/two-factor`);
  }

  setupTwoFactor(): Observable<TwoFactorSetup> {
    return this.http.post<TwoFactorSetup>(`${this.authUrl}/two-factor/setup`, {});
  }

  enableTwoFactor(code: string): Observable<TwoFactorRecoveryCodes> {
    return this.http.post<TwoFactorRecoveryCodes>(`${this.authUrl}/two-factor/enable`, { code });
  }

  regenerateRecoveryCodes(code: string): Observable<TwoFactorRecoveryCodes> {
    return this.http.post<TwoFactorRecoveryCodes>(`${this.authUrl}/two-factor/recovery-codes`, { code });
  }

  disableTwoFactor(code: string): Observable<void> {
    return this.http.post<void>(`${this.authUrl}/two-factor/disable`, { code });
  }

  register(username: string, password: string, role: 'ADMIN' | 'OPERATOR'): Observable<AuthResponse> {
    console.info('[AuthService] Registrando usuário:', username, 'role:', role);
    const body: RegisterRequest = { username, password, role };
    return this.http.post<AuthResponse>(`${this.authUrl}/register`, body).pipe(
      tap(res => console.info('[AuthService] Usuário registrado com sucesso:', res.username))
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    console.info('[AuthService] Alterando senha do usuário:', this.getUsername());
    return this.http.post<void>(`${this.authUrl}/change-password`, { currentPassword, newPassword });
  }

  forgotPassword(username: string): Observable<void> {
    return this.http.post<void>(`${this.authUrl}/forgot-password`, { username });
  }

  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.http.post<void>(`${this.authUrl}/reset-password`, { token, newPassword });
  }

  refreshToken(): Observable<AuthResponse> {
    const refreshToken = this.storage?.getItem('refreshToken') ?? null;
    if (!refreshToken) {
      console.warn('[AuthService] Refresh token não encontrado, realizando logout');
      this.logout();
      throw new Error('No refresh token');
    }
    console.info('[AuthService] Renovando token de acesso');
    const body: RefreshTokenRequest = { refreshToken };
    return this.http.post<AuthResponse>(`${this.authUrl}/refresh`, body).pipe(
      tap(res => {
        this.storeAuth(res);
        console.info('[AuthService] Token renovado com sucesso para:', res.username);
      })
    );
  }

  switchStore(storeId: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.authUrl}/stores/${encodeURIComponent(storeId)}/session`, {})
      .pipe(tap(res => this.storeAuth(res)));
  }

  checkSession(): Observable<unknown> {
    return this.http.get(`${this.authUrl}/me`);
  }

  logout(reason?: 'session-ended'): void {
    console.info('[AuthService] Realizando logout do usuário:', this.getUsername());
    const token = this.getToken();
    if (token && !reason) {
      this.http.post(`${this.authUrl}/logout`, {}).subscribe({
        error: () => console.warn('[AuthService] Erro ao invalidar token no servidor')
      });
    }
    this.storage?.removeItem('accessToken');
    this.storage?.removeItem('refreshToken');
    this.storage?.removeItem('username');
    this.storage?.removeItem('role');
    this.storage?.removeItem('tenantId');
    this.loggedIn$.next(false);
    this.router.navigate(['/login'], reason ? { queryParams: { sessao: 'encerrada' } } : {});
  }

  getToken(): string | null {
    return this.storage?.getItem('accessToken') ?? null;
  }

  getRole(): string | null {
    return this.storage?.getItem('role') ?? null;
  }

  getUsername(): string | null {
    return this.storage?.getItem('username') ?? null;
  }

  getUserId(): string | null {
    const token = this.getToken();
    if (!token) return null;
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(payload)).sub ?? null;
    } catch {
      return null;
    }
  }

  canManageAllProducts(): boolean {
    const role = this.getRole();
    return role === 'ADMIN' || role === 'TENANT_ADMIN' || role === 'SUPER_ADMIN';
  }

  isLoggedIn(): boolean {
    return this.hasToken();
  }

  get isAuthenticated$(): Observable<boolean> {
    return this.loggedIn$.asObservable();
  }

  isAdmin(): boolean {
    return this.getRole() === 'ADMIN';
  }

  isSuperAdmin(): boolean {
    return this.getRole() === 'SUPER_ADMIN';
  }

  isTenantAdmin(): boolean {
    return this.getRole() === 'TENANT_ADMIN';
  }

  canManageUsers(): boolean {
    const role = this.getRole();
    return role === 'ADMIN' || role === 'SUPER_ADMIN' || role === 'TENANT_ADMIN';
  }

  canManageTenantUsers(): boolean {
    const role = this.getRole();
    return role === 'ADMIN' || role === 'TENANT_ADMIN';
  }

  getTenantId(): string | null {
    return this.storage?.getItem('tenantId') ?? null;
  }

  private storeAuth(res: AuthResponse): void {
    this.storage?.setItem('accessToken', res.accessToken);
    this.storage?.setItem('refreshToken', res.refreshToken);
    this.storage?.setItem('username', res.username);
    this.storage?.setItem('role', res.role);
    if (res.tenantId) {
      this.storage?.setItem('tenantId', res.tenantId);
    } else {
      this.storage?.removeItem('tenantId');
    }
    this.loggedIn$.next(true);
    console.debug('[AuthService] Dados de autenticação armazenados para:', res.username);
  }

  private hasToken(): boolean {
    return !!this.storage?.getItem('accessToken');
  }
}
