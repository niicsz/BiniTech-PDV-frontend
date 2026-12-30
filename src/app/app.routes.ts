import { Route, Routes } from '@angular/router';
import { authGuard } from './auth/guards/auth.guard';
import { adminGuard } from './auth/guards/admin.guard';
import { superAdminGuard } from './auth/guards/super-admin.guard';
import { RouteSeo } from './core/seo.service';
import { FAQ_ITEMS } from './core/seo-content';

const seo = (data: RouteSeo) => ({ seo: data });

const homeStructuredData: Record<string, unknown> = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  '@id': 'https://www.binitechpdv.com.br/#faq',
  'url': 'https://www.binitechpdv.com.br/#faq',
  'inLanguage': 'pt-BR',
  'mainEntity': FAQ_ITEMS.map(item => ({
    '@type': 'Question',
    'name': item.q,
    'acceptedAnswer': {
      '@type': 'Answer',
      'text': item.a,
    },
  })),
};


function helpCenterRoute(path: string, tab?: 'novidades'): Route {
  const title = 'Ajuda e novidades | BiniTech PDV';
  return {
    path,
    title,
    data: { ...seo({ title, noindex: true }), ...(tab ? { tab } : {}) },
    loadComponent: () => import('./help/help-center.component').then(m => m.HelpCenterComponent),
    canActivate: [authGuard]
  };
}

export const routes: Routes = [
  {
    path: '',
    title: 'BiniTech PDV | Sistema de Ponto de Venda Online para Lojas',
    data: seo({
      title: 'BiniTech PDV | Sistema de Ponto de Venda Online para Lojas',
      description:
        'Sistema PDV online para mercadinhos, padarias e lojas de bairro. Caixa, estoque, fiado, delivery pelo WhatsApp, relatórios de lucro e NFC-e opcional na nuvem, sem instalar nada.',
      canonicalPath: '/',
      structuredData: homeStructuredData,
    }),
    loadComponent: () => import('./landing.component').then(m => m.LandingComponent)
  },
  {
    path: 'signup',
    title: 'Criar conta grátis | BiniTech PDV',
    data: seo({
      title: 'Criar conta grátis | BiniTech PDV',
      description:
        'Cadastre sua loja no BiniTech PDV e comece a vender em minutos. Sistema de ponto de venda online com estoque, crediário e relatórios.',
      noindex: true,
      canonicalPath: '/signup'
    }),
    loadComponent: () => import('./signup.component').then(m => m.SignupComponent)
  },
  {
    path: 'signup/success',
    title: 'Cadastro enviado | BiniTech PDV',
    data: seo({
      title: 'Cadastro enviado | BiniTech PDV',
      description: 'Seu cadastro no BiniTech PDV foi enviado e aguarda aprovação.',
      noindex: true,
      canonicalPath: '/signup/success'
    }),
    loadComponent: () => import('./signup-success.component').then(m => m.SignupSuccessComponent)
  },
  {
    path: 'sobre-nos',
    title: 'Sobre nós | BiniTech PDV — Sistema PDV para o comércio brasileiro',
    data: seo({
      title: 'Sobre nós | BiniTech PDV — Sistema PDV para o comércio brasileiro',
      description:
        'Conheça a BiniTech PDV: plataforma de ponto de venda na nuvem para pequenos e médios comércios, com estoque, caixa e relatórios.',
      canonicalPath: '/sobre-nos'
    }),
    loadComponent: () => import('./sobre-nos.component').then(m => m.SobreNosComponent)
  },
  {
    path: 'termos',
    title: 'Termos de uso | BiniTech PDV',
    data: seo({
      title: 'Termos de uso | BiniTech PDV',
      description: 'Termos de uso do BiniTech PDV, sistema de ponto de venda online.',
      canonicalPath: '/termos'
    }),
    loadComponent: () => import('./termos.component').then(m => m.TermosComponent)
  },
  {
    path: 'privacidade',
    title: 'Política de privacidade | BiniTech PDV',
    data: seo({
      title: 'Política de privacidade | BiniTech PDV',
      description: 'Política de privacidade do BiniTech PDV. Saiba como tratamos os dados da sua loja.',
      canonicalPath: '/privacidade'
    }),
    loadComponent: () => import('./privacidade.component').then(m => m.PrivacidadeComponent)
  },
  {
    path: 'login',
    title: 'Entrar | BiniTech PDV',
    data: seo({
      title: 'Entrar | BiniTech PDV',
      description: 'Acesse o BiniTech PDV com seu usuário e senha para abrir o caixa da sua loja.',
      noindex: true,
      canonicalPath: '/login'
    }),
    loadComponent: () =>
      import('./auth/components/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'forgot-password',
    title: 'Recuperar senha | BiniTech PDV',
    data: seo({
      title: 'Recuperar senha | BiniTech PDV',
      description: 'Redefina a senha da sua conta BiniTech PDV.',
      noindex: true,
      canonicalPath: '/forgot-password'
    }),
    loadComponent: () =>
      import('./auth/components/forgot-password/forgot-password.component').then(
        m => m.ForgotPasswordComponent
      )
  },
  {
    path: 'reset-password',
    title: 'Nova senha | BiniTech PDV',
    data: seo({
      title: 'Nova senha | BiniTech PDV',
      description: 'Defina uma nova senha para sua conta BiniTech PDV.',
      noindex: true,
      canonicalPath: '/reset-password'
    }),
    loadComponent: () =>
      import('./auth/components/reset-password/reset-password.component').then(
        m => m.ResetPasswordComponent
      )
  },
  {
    path: 'pdv',
    title: 'Frente de caixa | BiniTech PDV',
    data: seo({ title: 'Frente de caixa | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./pos/components/pos-screen/pos-screen.component').then(m => m.PosScreenComponent),
    canActivate: [authGuard]
  },
  {
    path: 'comandas',
    title: 'Comandas | BiniTech PDV',
    data: seo({ title: 'Comandas | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./pre-sales/pre-sale-counter.component').then(m => m.PreSaleCounterComponent),
    canActivate: [authGuard]
  },
  {
    path: 'products',
    title: 'Produtos | BiniTech PDV',
    data: seo({ title: 'Produtos | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./products/components/product-list/product-list.component').then(m => m.ProductListComponent),
    canActivate: [authGuard]
  },
  {
    path: 'products/import',
    title: 'Importar produtos | BiniTech PDV',
    data: seo({ title: 'Importar produtos | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./products/components/product-import/product-import.component').then(m => m.ProductImportComponent),
    canActivate: [authGuard]
  },
  {
    path: 'promocoes',
    title: 'Promoções | BiniTech PDV',
    data: seo({ title: 'Promoções | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./promotions/promotions.component').then(m => m.PromotionsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'sales-report',
    title: 'Relatórios | BiniTech PDV',
    data: seo({ title: 'Relatórios | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./sales/components/sales-report/sales-report.component').then(m => m.SalesReportComponent),
    canActivate: [authGuard]
  },
  {
    path: 'cash-sessions',
    title: 'Caixas | BiniTech PDV',
    data: seo({ title: 'Caixas | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./cash/cash-sessions.component').then(m => m.CashSessionsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'clientes',
    title: 'Clientes | BiniTech PDV',
    data: seo({ title: 'Clientes | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./customers/customers.component').then(m => m.CustomersComponent),
    canActivate: [authGuard]
  },
  {
    path: 'debtors',
    title: 'Devedores | BiniTech PDV',
    data: seo({ title: 'Devedores | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./debtors/components/debtors-list/debtors-list.component').then(m => m.DebtorsListComponent),
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    title: 'Admin | BiniTech PDV',
    data: seo({ title: 'Admin | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./admin-dashboard.component').then(m => m.AdminDashboardComponent),
    canActivate: [superAdminGuard]
  },
  {
    path: 'users',
    title: 'Usuários | BiniTech PDV',
    data: seo({ title: 'Usuários | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./users/user-management.component').then(m => m.UserManagementComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'lojas',
    title: 'Lojas | BiniTech PDV',
    data: seo({ title: 'Lojas | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./stores/stores.component').then(m => m.StoresComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'escolher-loja',
    title: 'Escolher loja | BiniTech PDV',
    data: seo({ title: 'Escolher loja | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./stores/store-chooser.component').then(m => m.StoreChooserComponent),
    canActivate: [authGuard]
  },
  helpCenterRoute('ajuda'),
  helpCenterRoute('novidades', 'novidades'),
  {
    path: 'liberacoes',
    title: 'Liberações do caixa | BiniTech PDV',
    data: seo({ title: 'Liberações do caixa | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./approvals/approvals.component').then(m => m.ApprovalsComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'pix',
    title: 'Pix integrado | BiniTech PDV',
    data: seo({ title: 'Pix integrado | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./pix/pix-settings.component').then(m => m.PixSettingsComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'fiscal',
    title: 'Nota Fiscal | BiniTech PDV',
    data: seo({ title: 'Nota Fiscal | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./fiscal/fiscal-settings.component').then(m => m.FiscalSettingsComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'fiscal/documentos',
    title: 'Notas emitidas | BiniTech PDV',
    data: seo({ title: 'Notas emitidas | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./fiscal/fiscal-documents.component').then(m => m.FiscalDocumentsComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'delivery',
    title: 'Delivery | BiniTech PDV',
    data: seo({ title: 'Delivery | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./delivery/delivery-admin.component').then(m => m.DeliveryAdminComponent),
    canActivate: [authGuard]
  },
  {
    path: 'pedir/:slug',
    title: 'Peça online',
    data: seo({ title: 'Peça online', noindex: true }),
    loadComponent: () => import('./delivery/storefront.component').then(m => m.StorefrontComponent)
  },
  {
    path: 'pedir/:slug/pedido/:orderId',
    title: 'Acompanhe seu pedido',
    data: seo({ title: 'Acompanhe seu pedido', noindex: true }),
    loadComponent: () => import('./delivery/order-tracking.component').then(m => m.OrderTrackingComponent)
  },
  { path: 'register', redirectTo: 'users', pathMatch: 'full' },
  {
    path: 'change-password',
    title: 'Alterar senha | BiniTech PDV',
    data: seo({ title: 'Alterar senha | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./auth/components/change-password/change-password.component').then(
        m => m.ChangePasswordComponent
      ),
    canActivate: [authGuard]
  },
  {
    path: 'security',
    title: 'Segurança | BiniTech PDV',
    data: seo({ title: 'Segurança | BiniTech PDV', noindex: true }),
    loadComponent: () =>
      import('./auth/components/two-factor-settings/two-factor-settings.component').then(
        m => m.TwoFactorSettingsComponent
      ),
    canActivate: [authGuard]
  },
  {
    path: 'billing',
    title: 'Assinatura | BiniTech PDV',
    data: seo({ title: 'Assinatura | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./billing.component').then(m => m.BillingComponent),
    canActivate: [authGuard]
  },
  {
    path: '**',
    title: 'Página não encontrada | BiniTech PDV',
    data: seo({ title: 'Página não encontrada | BiniTech PDV', noindex: true }),
    loadComponent: () => import('./not-found.component').then(m => m.NotFoundComponent)
  }
];
