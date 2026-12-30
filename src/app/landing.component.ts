import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FAQ_ITEMS } from './core/seo-content';
import { ThemeService } from './shared/services/theme.service';
import { AnalyticsService } from './core/analytics.service';
import { LandingDemoComponent } from './landing-demo.component';
import { LandingStoriesComponent } from './landing-stories.component';
import { CycleSwitchComponent } from './shared/cycle-switch.component';
import {
  BillingCycle,
  EXTRA_USER_MONTHLY_PRICE,
  FREE_MONTHS,
  PLAN_MONTHLY_PRICE,
  operatorsLabel,
  productsLabel,
  brl,
  monthlyEquivalent,
  yearlyPrice,
} from './core/plans';


@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, LandingDemoComponent, LandingStoriesComponent, CycleSwitchComponent],
  template: `
    <div class="lp">

      <div class="ticker" aria-hidden="true">
        <div class="ticker-track">
          <span *ngFor="let _ of [0,1]" class="ticker-run">
            Mercadinhos <i>✺</i> Padarias <i>✺</i> Lojas de bairro <i>✺</i> Hortifrúti
            <i>✺</i> Açougues <i>✺</i> Papelarias <i>✺</i> Adegas <i>✺</i> Conveniências
            <i>✺</i> Farmácias <i>✺</i> Pet shops <i>✺</i>
          </span>
        </div>
      </div>


      <header class="nav">
        <div class="nav-inner">
          <a class="brand" href="#top" aria-label="BiniTech PDV, voltar ao início">
            <span class="brand-mark"><mat-icon>point_of_sale</mat-icon></span>
            <span class="brand-name">BiniTech<em>PDV</em></span>
          </a>
          <nav class="nav-links">
            <a href="#recursos">Recursos</a>
            <a href="#planos">Planos</a>
            <a href="#faq">Dúvidas</a>
            <a routerLink="/sobre-nos">Sobre</a>
          </nav>
          <div class="nav-cta">
            <button class="theme-toggle" type="button" (click)="themeService.toggleTheme()"
                    [attr.aria-label]="themeService.isDarkMode() ? 'Ativar modo claro' : 'Ativar modo noturno'"
                    [title]="themeService.isDarkMode() ? 'Ativar modo claro' : 'Ativar modo noturno'">
              <mat-icon>{{ themeService.isDarkMode() ? 'light_mode' : 'dark_mode' }}</mat-icon>
            </button>
            <a class="ghost" routerLink="/login">Entrar</a>
            <a class="btn btn-solid" routerLink="/signup" (click)="trackCta('header')">
              Começar grátis <mat-icon>north_east</mat-icon>
            </a>
          </div>
        </div>
      </header>


      <section class="hero" id="top">
        <div class="hero-inner">
          <div class="hero-copy reveal">
            <span class="eyebrow"><span class="blip"></span> Gestão multi-loja na nuvem</span>
            <h1>
              Sistema PDV online<br />
              que faz sua loja <span class="mark-word">vender mais</span>
              <span class="serif-stamp">.</span>
            </h1>
            <p class="lede">
              Ponto de venda na nuvem para mercadinhos, padarias e lojas de bairro:
              frente de caixa, estoque, crediário, delivery com pedido pelo WhatsApp,
              relatórios de lucro e NFC-e opcional direto na SEFAZ. Comece em minutos, sem instalar nada no balcão.
            </p>
            <div class="hero-actions">
              <a class="btn btn-solid btn-lg" routerLink="/signup" (click)="trackCta('hero')">
                Testar 7 dias grátis <mat-icon>arrow_forward</mat-icon>
              </a>
              <a class="btn btn-outline btn-lg" href="#demo">Ver como funciona</a>
            </div>
            <ul class="hero-stats">
              <li><strong>2 min</strong><span>pra abrir o caixa</span></li>
              <li><strong>0</strong><span>instalação</span></li>
              <li><strong>100%</strong><span>na nuvem</span></li>
            </ul>
          </div>


          <div class="hero-visual reveal" style="animation-delay:.15s">
            <div class="receipt">
              <div class="receipt-head">
                <span class="r-store">BINITECH&nbsp;PDV</span>
                <span class="r-sub">FRENTE DE CAIXA · CUPOM</span>
              </div>
              <div class="r-rule"></div>
              <div class="r-line"><span>Arroz tipo 1 · 5kg</span><b>27,90</b></div>
              <div class="r-line"><span>Refrigerante · 2L</span><b>8,50</b></div>
              <div class="r-line"><span>Café torrado · 500g</span><b>19,90</b></div>
              <div class="r-line r-cpf"><span>CPF na nota</span><b>***.***.***-25</b></div>
              <div class="r-rule dashed"></div>
              <div class="r-total"><span>TOTAL</span><b>R$ 56,30</b></div>
              <div class="r-pay"><span>Pix · aprovado</span><b>56,30</b></div>
              <div class="r-rule dashed"></div>
              <button class="r-finish" type="button">
                <mat-icon>check_circle</mat-icon> Venda finalizada
              </button>
              <div class="r-barcode" aria-hidden="true"></div>
              <div class="r-foot">OBRIGADO · NFC-e AUTORIZADA</div>
            </div>
            <div class="stamp">
              <div class="stamp-num">+ R$ 4.280</div>
              <div class="stamp-label">vendas hoje</div>
            </div>
          </div>
        </div>
      </section>


      <section class="strip">
        <div class="strip-inner">
          <div class="strip-item"><b>Pix · Cartão · Fiado</b><span>todas as formas de pagamento</span></div>
          <div class="strip-item"><b>NFC-e opcional</b><span>direto na SEFAZ</span></div>
          <div class="strip-item"><b>Delivery pelo WhatsApp</b><span>cardápio online da sua loja</span></div>
          <div class="strip-item"><b>Lucro por período</b><span>faturamento, custo e margem</span></div>
        </div>
      </section>


      <app-landing-demo />

      <section class="features" id="recursos">
        <div class="section-head">
          <span class="kicker">[ tudo em um só lugar ]</span>
          <h2>Recursos feitos para<br /> o seu balcão</h2>
          <p>Do caixa à nota fiscal, do estoque ao relatório de lucro, sem dor de cabeça.</p>
        </div>
        <div class="feature-grid">
          <article class="feature reveal" *ngFor="let f of features; let i = index"
                   [style.animation-delay]="(i * 0.06) + 's'">
            <span class="feature-num">{{ pad(i + 1) }}</span>
            <div class="feature-ico"><mat-icon>{{ f.icon }}</mat-icon></div>
            <h3>{{ f.title }}</h3>
            <p>{{ f.desc }}</p>
          </article>
        </div>
      </section>


      <app-landing-stories />

      <section class="clients" id="clientes" aria-labelledby="clients-heading">
        <div class="section-head">
          <span class="kicker">[ clientes ]</span>
          <h2 id="clients-heading">Clientes que<br /> confiam em nós</h2>
        </div>
        <ul class="client-list">
          <li class="client reveal">
            <img src="clientes/banca-oz-bini.jpg" alt="Logo da Banca Oz Bini" width="88" height="88" loading="lazy" />
            <div class="client-info">
              <strong>Banca Oz Bini</strong>
              <span class="stars" role="img" aria-label="Avaliação 5 de 5 estrelas">
                <mat-icon>star</mat-icon><mat-icon>star</mat-icon><mat-icon>star</mat-icon><mat-icon>star</mat-icon><mat-icon>star</mat-icon>
                <b>5,0</b>
              </span>
              <blockquote class="quote">
                <p>&ldquo;Fácil de usar no balcão. Passo as vendas rapidinho e no fim do dia já sei quanto entrou e quanto lucrei.&rdquo;</p>
                <cite>Dono da Banca Oz Bini, Osasco</cite>
              </blockquote>
            </div>
          </li>
        </ul>
      </section>

      <section class="pricing" id="planos">
        <div class="section-head">
          <span class="kicker">[ planos ]</span>
          <h2>Preço justo,<br /> sem surpresa</h2>
          <p>Escolha o tamanho da sua operação. Todos os planos têm caixa, estoque, fiado, NFC-e opcional
            e segurança em dois fatores. Pague por mês ou por ano, no cartão ou no Pix.</p>
        </div>
        <div class="promo-strip reveal" role="note">
          <mat-icon>local_offer</mat-icon>
          <span><b>Novo plano anual:</b> pague 10 meses e use 12. Vendas ilimitadas em todos os planos e o Pro <b>R$ 50 mais barato</b>.</span>
        </div>
        <div class="cycle-row reveal">
          <app-cycle-switch [cycle]="cycle()" (picked)="setCycle($event)"></app-cycle-switch>
        </div>
        <div class="plan-grid">
          <article class="plan reveal" *ngFor="let p of plans; let i = index"
                   [class.featured]="p.featured" [style.animation-delay]="(i * 0.08) + 's'">
            <div class="plan-badge" *ngIf="p.featured">{{ badge(p) }}</div>
            <h3>{{ p.name }}</h3>
            @if (cycle() === 'YEARLY') {
              <div class="was-price">de <s>R$ {{ brl(p.price * 12) }}</s> por</div>
              <div class="plan-price">
                <span class="cur">R$</span><span class="num">{{ brl(yearly(p.price)) }}</span><span class="per">/ano</span>
              </div>
              <p class="cycle-note">equivale a R$ {{ brl(equivalent(p.price)) }}/mês, cobrado uma vez por ano</p>
            } @else {
              <div class="was-price" *ngIf="p.oldPrice">de <s>R$ {{ p.oldPrice }}</s> por</div>
              <div class="plan-price">
                <span class="cur">R$</span><span class="num">{{ p.price }}</span><span class="per">/mês</span>
              </div>
              <p class="cycle-note">ou R$ {{ brl(yearly(p.price)) }} no anual, com {{ freeMonths }} meses grátis</p>
            }
            <div class="plan-rule"></div>
            <ul>
              <li *ngFor="let up of p.upgrades" class="upgrade">
                <mat-icon>check</mat-icon>
                <span><s>{{ up.was }}</s><b>{{ up.now }}</b></span>
              </li>
              <li *ngFor="let item of p.items"><mat-icon>check</mat-icon> {{ item }}</li>
            </ul>
            <a class="btn plan-cta" [class.btn-solid]="p.featured" [class.btn-outline]="!p.featured"
               routerLink="/signup" [queryParams]="cycle() === 'YEARLY' ? { ciclo: 'anual' } : null"
               (click)="trackCta('plans', p.name)">
              Assinar {{ p.name }}
            </a>
          </article>
        </div>
        <ul class="plan-notes reveal">
          <li><mat-icon>badge</mat-icon><span><b>Operador</b> é quem usa o caixa. O administrador da loja não conta no limite.</span></li>
          <li><mat-icon>person_add</mat-icon><span><b>Precisa de mais gente?</b> Usuário adicional por R$ {{ extraUser }}/mês (R$ {{ brl(yearly(extraUser)) }}/ano no anual), em qualquer plano, na mesma fatura.</span></li>
          <li><mat-icon>inventory_2</mat-icon><span><b>Chegou ao limite de produtos?</b> Inative os que não vende mais ou mude de plano. Não cobramos por produto ou venda a mais.</span></li>
          <li><mat-icon>card_giftcard</mat-icon><span><b>7 dias grátis:</b> use tudo sem cartão a partir da aprovação da conta. Depois, assine para continuar.</span></li>
          <li><mat-icon>event_available</mat-icon><span><b>Plano anual:</b> pague 10 mensalidades e use 12 meses. No cartão renova a cada 12 meses; no Pix você paga o ano de uma vez.</span></li>
          <li><mat-icon>swap_horiz</mat-icon><span><b>Sem fidelidade no mensal:</b> troque de plano ou cancele quando quiser, direto em Assinatura. Sem taxa de adesão.</span></li>
        </ul>
      </section>


      <section class="faq" id="faq" aria-labelledby="faq-heading">
        <div class="section-head">
          <span class="kicker">[ dúvidas frequentes ]</span>
          <h2 id="faq-heading">Perguntas sobre o<br /> sistema PDV</h2>
          <p>Respostas diretas para quem busca um ponto de venda simples e online.</p>
        </div>
        <div class="faq-list">
          <details class="faq-item reveal" *ngFor="let item of faqs; let i = index"
                   [style.animation-delay]="(i * 0.05) + 's'" (toggle)="onFaqToggle($event, i)">
            <summary>{{ item.q }}</summary>
            <p>{{ item.a }}</p>
          </details>
        </div>
      </section>


      <section class="cta-band">
        <div class="cta-inner">
          <span class="cta-kicker">✺ Comece hoje ✺</span>
          <h2>Pronto para modernizar sua loja?</h2>
          <p>Crie sua conta e teste por 7 dias grátis, sem cartão e sem compromisso. Depois, escolha como pagar.</p>
          <a class="btn cta-btn btn-lg" routerLink="/signup" (click)="trackCta('footer_cta')">
            Começar grátis <mat-icon>arrow_forward</mat-icon>
          </a>
        </div>
      </section>


      <footer class="footer">
        <div class="footer-inner">
          <div class="footer-brand">
            <a class="brand" href="#top" aria-label="BiniTech PDV, voltar ao início">
              <span class="brand-mark"><mat-icon>point_of_sale</mat-icon></span>
              <span class="brand-name">BiniTech<em>PDV</em></span>
            </a>
            <p>Gestão de vendas e sistema PDV online para o comércio brasileiro.</p>
          </div>
          <div class="footer-col">
            <h4>Produto</h4>
            <a href="#recursos">Recursos</a>
            <a href="#planos">Planos</a>
            <a href="#faq">Dúvidas frequentes</a>
            <a routerLink="/login">Entrar</a>
          </div>
          <div class="footer-col">
            <h4>Empresa</h4>
            <a routerLink="/sobre-nos">Sobre nós</a>
            <a routerLink="/signup">Criar conta</a>
          </div>
          <div class="footer-col">
            <h4>Legal</h4>
            <a routerLink="/termos">Termos de uso</a>
            <a routerLink="/privacidade">Privacidade</a>
            <button type="button" class="footer-link" (click)="analytics.reopenConsent()">Preferências de cookies</button>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© {{ year }} BiniTech PDV</span>
          <span>Feito para o balcão brasileiro
            <svg viewBox="0 0 20 14" width="20" height="14" role="img" aria-label="Bandeira do Brasil"
                 style="vertical-align:-2px; margin-left:4px; border-radius:2px">
              <rect width="20" height="14" fill="#009C3B" />
              <polygon points="10,1.6 18.4,7 10,12.4 1.6,7" fill="#FFDF00" />
              <circle cx="10" cy="7" r="3.5" fill="#002776" />
              <path d="M6.6 6.4 Q10 5.3 13.45 7.5" fill="none" stroke="#fff" stroke-width=".7" />
            </svg>
          </span>
        </div>
      </footer>
    </div>
  `,
  styles: [`

    .lp {

      --paper:var(--bg);
      --paper-2:var(--surface-alt);
      --ink:var(--text);
      --ink-2:var(--text-secondary);
      --ink-3:var(--text-tertiary);
      --line:var(--border);
      --vermillion:var(--primary);
      --vermillion-d:var(--primary-dark);
      --money:var(--success);
      --ochre:var(--accent);
      --band:#241a12;
      --band-text:#f3ede1;
      --hard:var(--ink);

      font-family:'Hanken Grotesk',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
      color:var(--ink); background:var(--paper); overflow-x:hidden;

      background-image:
        radial-gradient(circle at 18% 12%, rgba(212,57,26,0.05), transparent 38%),
        radial-gradient(circle at 88% 0%, rgba(28,107,70,0.05), transparent 34%);
    }
    :host-context(body.dark-theme) .lp{ --band:#0f0b08; --hard:#000; }
    :host-context(body.dark-theme) .brand-name em, :host-context(body.dark-theme) .mark-word{ color:var(--vermillion); }
    .lp *{ box-sizing:border-box; }
    .lp a{ cursor:pointer; text-decoration:none; }


    .btn{ display:inline-flex; align-items:center; gap:8px; font-family:inherit;
      font-weight:700; font-size:15px; line-height:1; border-radius:2px; border:2px solid var(--ink);
      padding:13px 20px; transition:transform .18s cubic-bezier(.2,.8,.2,1), box-shadow .18s, background .18s; }
    .btn mat-icon{ font-size:18px; width:18px; height:18px; }
    .btn-solid{ background:var(--vermillion); color:#fff; box-shadow:4px 4px 0 var(--hard); }
    .btn-solid:hover{ transform:translate(-2px,-2px); box-shadow:6px 6px 0 var(--hard); }
    .btn-outline{ background:transparent; color:var(--ink); box-shadow:4px 4px 0 transparent; }
    .btn-outline:hover{ background:var(--ink); color:var(--paper); }
    .btn-lg{ padding:16px 26px; font-size:16px; }


    .brand{ display:inline-flex; align-items:center; gap:11px; color:var(--ink); }
    .brand-mark{ display:grid; place-items:center; width:38px; height:38px; border-radius:3px;
      background:var(--vermillion); border:2px solid var(--ink); box-shadow:3px 3px 0 var(--hard); }
    .brand-mark mat-icon{ color:#fff; font-size:21px; width:21px; height:21px; }
    .brand-name{ font-family:'Fraunces',serif; font-weight:800; font-size:21px; letter-spacing:-.4px; }
    .brand-name em{ font-style:normal; color:var(--primary-text); }


    .ticker{ background:var(--band); color:var(--band-text); overflow:hidden; border-bottom:2px solid var(--band); }
    .ticker-track{ display:flex; width:max-content; animation:ticker 38s linear infinite; }
    .ticker-run{ display:inline-flex; align-items:center; gap:18px; padding:8px 18px; white-space:nowrap;
      font-family:'Spline Sans Mono',monospace; font-size:12.5px; letter-spacing:1px; text-transform:uppercase; }
    .ticker-run i{ color:var(--vermillion); font-style:normal; }
    @keyframes ticker{ to{ transform:translateX(-50%); } }


    .nav{ position:sticky; top:0; z-index:50; background:color-mix(in srgb, var(--paper) 82%, transparent);
      backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px); border-bottom:2px solid var(--ink); }
    .nav-inner{ max-width:1200px; margin:0 auto; padding:14px 28px; display:flex; align-items:center; gap:26px; }
    .nav-links{ display:flex; gap:28px; margin-left:14px; }
    .nav-links a{ color:var(--ink-2); font-weight:600; font-size:15px; position:relative; }
    .nav-links a::after{ content:''; position:absolute; left:0; bottom:-5px; width:0; height:2px;
      background:var(--vermillion); transition:width .22s; }
    .nav-links a:hover{ color:var(--ink); }
    .nav-links a:hover::after{ width:100%; }
    .nav-cta{ margin-left:auto; display:flex; align-items:center; gap:18px; }
    .nav-cta .ghost{ color:var(--ink); font-weight:700; font-size:15px; }
    .nav-cta .btn{ padding:10px 16px; font-size:14px; }
    .theme-toggle{ display:grid; place-items:center; width:40px; height:40px; padding:0; flex:0 0 40px;
      border:2px solid var(--ink); border-radius:50%; background:var(--surface); color:var(--ink);
      box-shadow:3px 3px 0 var(--hard); transition:transform .18s, box-shadow .18s, background .18s; }
    .theme-toggle:hover{ transform:translate(-1px,-1px); box-shadow:4px 4px 0 var(--hard); background:var(--paper-2); }
    .theme-toggle:focus-visible{ outline:3px solid var(--vermillion); outline-offset:3px; }
    .theme-toggle mat-icon{ font-size:20px; width:20px; height:20px; }


    .hero{ position:relative; }
    .hero-inner{ max-width:1200px; margin:0 auto; padding:74px 28px 88px;
      display:grid; grid-template-columns:1.08fr 0.92fr; gap:60px; align-items:center; }
    .eyebrow{ display:inline-flex; align-items:center; gap:9px; font-family:'Spline Sans Mono',monospace;
      font-size:12.5px; font-weight:600; letter-spacing:.5px; text-transform:uppercase; color:var(--primary-text);
      background:var(--surface); border:2px solid var(--ink); border-radius:100px; padding:7px 15px;
      box-shadow:3px 3px 0 var(--hard); }
    .blip{ width:9px; height:9px; border-radius:50%; background:var(--money);
      box-shadow:0 0 0 4px rgba(28,107,70,0.18); animation:pulse 2s ease-in-out infinite; }
    @keyframes pulse{ 50%{ box-shadow:0 0 0 7px rgba(28,107,70,0); } }

    .hero h1{ font-family:'Fraunces',serif; font-weight:800; font-size:clamp(40px,6vw,76px);
      line-height:0.98; letter-spacing:-2px; margin:26px 0 22px; color:var(--ink); }
    .mark-word{ position:relative; color:var(--primary-text); white-space:nowrap; }
    .mark-word::after{ content:''; position:absolute; left:-2px; right:-2px; bottom:6px; height:14px; z-index:-1;
      background:var(--ochre); opacity:.32; transform:rotate(-1deg); }
    .serif-stamp{ color:var(--money); }
    .lede{ font-size:19px; line-height:1.6; color:var(--ink-2); max-width:500px; margin:0 0 32px; }
    .hero-actions{ display:flex; gap:16px; flex-wrap:wrap; }

    .hero-stats{ list-style:none; display:flex; gap:34px; margin:38px 0 0; padding:30px 0 0;
      border-top:2px dashed var(--line); }
    .hero-stats strong{ display:block; font-family:'Fraunces',serif; font-weight:800; font-size:30px;
      letter-spacing:-1px; color:var(--ink); }
    .hero-stats span{ font-family:'Spline Sans Mono',monospace; font-size:11.5px; text-transform:uppercase;
      letter-spacing:.6px; color:var(--ink-3); }


    .hero-visual{ position:relative; display:flex; justify-content:center; }
    .receipt{ position:relative; width:340px; max-width:100%; background:var(--surface);
      padding:26px 26px 18px; transform:rotate(1.4deg); filter:drop-shadow(14px 18px 0 rgba(36,26,18,0.12));

      -webkit-mask:
        radial-gradient(9px at 9px 0, transparent 98%, #000) repeat-x 0 0/22px 9px,
        radial-gradient(9px at 9px 100%, transparent 98%, #000) repeat-x 0 100%/22px 9px,
        linear-gradient(#000,#000) no-repeat 0 9px/100% calc(100% - 18px);
      mask:
        radial-gradient(9px at 9px 0, transparent 98%, #000) repeat-x 0 0/22px 9px,
        radial-gradient(9px at 9px 100%, transparent 98%, #000) repeat-x 0 100%/22px 9px,
        linear-gradient(#000,#000) no-repeat 0 9px/100% calc(100% - 18px);
      transition:transform .4s cubic-bezier(.2,.8,.2,1); }
    .receipt:hover{ transform:rotate(0deg); }
    .receipt-head{ text-align:center; padding:6px 0 12px; }
    .r-store{ display:block; font-family:'Fraunces',serif; font-weight:900; font-size:24px; letter-spacing:1px; }
    .r-sub{ font-family:'Spline Sans Mono',monospace; font-size:10.5px; letter-spacing:1.5px; color:var(--ink-3); }
    .r-rule{ height:0; border-top:2px solid var(--ink); margin:10px 0; }
    .r-rule.dashed{ border-top:2px dashed var(--line); }
    .r-line,.r-total,.r-pay{ display:flex; justify-content:space-between; align-items:baseline;
      font-family:'Spline Sans Mono',monospace; font-size:13.5px; padding:7px 0; color:var(--ink); }
    .r-line span{ color:var(--ink-2); }
    .r-line b{ font-weight:600; }
    .r-total{ font-size:15px; font-weight:700; }
    .r-total b{ font-family:'Fraunces',serif; font-size:26px; font-weight:800; }
    .r-pay{ font-size:12px; color:var(--money); padding-top:2px; }
    .r-cpf{ font-size:12px; padding:3px 0; }
    .r-cpf span, .r-cpf b{ color:var(--ink-3); font-weight:400; }
    .r-pay b{ color:var(--money); }
    .r-finish{ width:100%; border:2px solid var(--ink); background:var(--money); color:#fff;
      font-family:'Hanken Grotesk',sans-serif; font-weight:700; font-size:14.5px; padding:13px;
      display:flex; align-items:center; justify-content:center; gap:8px; cursor:default; margin:8px 0 16px;
      box-shadow:3px 3px 0 var(--hard); }
    .r-finish mat-icon{ font-size:18px; width:18px; height:18px; }
    .r-barcode{ height:46px; margin:4px 6px 10px;
      background:repeating-linear-gradient(90deg, var(--ink) 0 2px, transparent 2px 4px,
        var(--ink) 4px 7px, transparent 7px 9px, var(--ink) 9px 10px, transparent 10px 14px); }
    .r-foot{ text-align:center; font-family:'Spline Sans Mono',monospace; font-size:10.5px;
      letter-spacing:2px; color:var(--ink-3); }

    .stamp{ position:absolute; bottom:6px; left:-10px; background:var(--vermillion); color:#fff;
      border:2px solid var(--ink); padding:12px 16px; transform:rotate(-5deg); box-shadow:4px 4px 0 var(--hard);
      animation:float 4.5s ease-in-out infinite; }
    .stamp-num{ font-family:'Fraunces',serif; font-weight:800; font-size:21px; letter-spacing:-.5px; }
    .stamp-label{ font-family:'Spline Sans Mono',monospace; font-size:10px; text-transform:uppercase;
      letter-spacing:1px; opacity:.92; }
    @keyframes float{ 50%{ transform:rotate(-5deg) translateY(-9px); } }


    .strip{ background:var(--band); color:var(--band-text); border-top:2px solid var(--band); border-bottom:2px solid var(--band); }
    .strip-inner{ max-width:1200px; margin:0 auto; padding:26px 28px; display:grid;
      grid-template-columns:repeat(4,1fr); gap:24px; }
    .strip-item{ display:flex; flex-direction:column; gap:5px; position:relative; padding-left:18px; }
    .strip-item::before{ content:'✺'; position:absolute; left:0; top:1px; color:var(--vermillion); }
    .strip-item b{ font-family:'Fraunces',serif; font-weight:700; font-size:18px; }
    .strip-item span{ font-family:'Spline Sans Mono',monospace; font-size:11px; text-transform:uppercase;
      letter-spacing:.6px; color:#b3a795; }


    .section-head{ max-width:1200px; margin:0 auto; padding:0 28px; }
    .kicker{ font-family:'Spline Sans Mono',monospace; font-size:13px; font-weight:600; letter-spacing:1px;
      text-transform:uppercase; color:var(--primary-text); }
    .section-head h2{ font-family:'Fraunces',serif; font-weight:800; font-size:clamp(32px,4.5vw,52px);
      line-height:1; letter-spacing:-1.5px; margin:14px 0 14px; }
    .section-head p{ font-size:18px; color:var(--ink-2); max-width:520px; margin:0; }


    .features{ padding:96px 0; }
    .clients{ padding:24px 0 72px; }
    .client-list{ width:min(1144px, calc(100% - 56px)); margin:34px auto 0; padding:0; list-style:none;
      display:flex; flex-wrap:wrap; gap:18px; }
    .client{ display:flex; align-items:flex-start; gap:16px; padding:16px 22px 16px 16px; background:var(--surface);
      border:2px solid var(--ink); border-radius:3px; box-shadow:5px 5px 0 var(--ink); }
    .client img{ width:88px; height:88px; border-radius:10px; object-fit:contain; background:#000; border:2px solid var(--ink); flex-shrink:0; }
    .client-info{ display:flex; flex-direction:column; gap:6px; }
    .client-info strong{ font-family:'Fraunces',serif; font-size:21px; font-weight:700; letter-spacing:-.3px; color:var(--ink); }
    .stars{ display:inline-flex; align-items:center; gap:1px; color:var(--ochre); }
    .stars mat-icon{ font-size:20px; width:20px; height:20px; }
    .quote{ margin:4px 0 0; padding:0; max-width:46ch; }
    .quote p{ margin:0; font-size:15.5px; line-height:1.5; color:var(--ink); }
    .quote cite{ display:block; margin-top:6px; font-style:normal; font-family:'Spline Sans Mono',monospace; font-size:12px; color:var(--text-secondary, #6b5d50); }
    .stars b{ margin-left:8px; font-family:'Spline Sans Mono',monospace; font-size:14px; color:var(--ink); }
    .feature-grid{ width:min(1144px, calc(100% - 56px)); margin:46px auto 0; display:grid;
      grid-template-columns:repeat(3,1fr); gap:0; border-top:2px solid var(--ink); border-left:2px solid var(--ink); }
    .feature{ position:relative; padding:34px 30px 38px; border-right:2px solid var(--ink);
      border-bottom:2px solid var(--ink); background:var(--surface); transition:background .2s; }
    .feature:hover{ background:var(--paper-2); }
    .feature-num{ position:absolute; top:18px; right:20px; font-family:'Spline Sans Mono',monospace;
      font-size:13px; color:var(--ink-3); }
    .feature-ico{ display:grid; place-items:center; width:52px; height:52px; border-radius:3px;
      background:var(--vermillion); border:2px solid var(--ink); box-shadow:3px 3px 0 var(--hard); margin-bottom:22px; }
    .feature:nth-child(3n+2) .feature-ico{ background:var(--money); }
    .feature:nth-child(3n) .feature-ico{ background:var(--ochre); }
    .feature-ico mat-icon{ color:#fff; font-size:26px; width:26px; height:26px; }
    .feature h3{ font-family:'Fraunces',serif; font-weight:700; font-size:21px; letter-spacing:-.4px; margin:0 0 9px; }
    .feature p{ font-size:15px; line-height:1.6; color:var(--ink-2); margin:0; }


    .pricing{ padding:30px 0 110px; }
    .plan-grid{ max-width:1200px; margin:46px auto 0; padding:0 28px; display:grid;
      grid-template-columns:repeat(3,1fr); gap:26px; align-items:stretch; }
    .plan{ position:relative; background:var(--surface); border:2px solid var(--ink); border-radius:3px;
      padding:34px 30px; display:flex; flex-direction:column; box-shadow:6px 6px 0 var(--hard);
      transition:transform .2s, box-shadow .2s; }
    .plan:hover{ transform:translate(-3px,-3px); box-shadow:9px 9px 0 var(--hard); }
    .plan.featured{ background:var(--band); color:var(--band-text); }
    .plan.featured h3{ color:var(--band-text); }
    :host-context(body.dark-theme) .plan.featured{ border-color:var(--vermillion); box-shadow:6px 6px 0 var(--vermillion-d); }
    .plan-badge{ position:absolute; top:-15px; left:30px; background:var(--vermillion); color:#fff;
      font-family:'Spline Sans Mono',monospace; font-size:11px; font-weight:600; letter-spacing:.8px;
      text-transform:uppercase; padding:6px 13px; border:2px solid var(--ink); box-shadow:3px 3px 0 rgba(36,26,18,.4); }
    .plan h3{ font-family:'Fraunces',serif; font-weight:700; font-size:23px; margin:0 0 8px; letter-spacing:-.4px; }
    .plan-notes{ width:min(1144px, calc(100% - 56px)); margin:30px auto 0; padding:0; list-style:none;
      display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12px 28px; }
    .plan-notes li{ display:flex; gap:10px; align-items:flex-start; font-size:14.5px; line-height:1.5; color:var(--ink-2); }
    .plan-notes mat-icon{ color:var(--vermillion); flex-shrink:0; font-size:20px; width:20px; height:20px; margin-top:2px; }
    .plan-notes b{ color:var(--ink); }
    @media (max-width: 760px){ .plan-notes{ grid-template-columns:1fr; } }
    .promo-strip{ width:min(1144px, calc(100% - 56px)); margin:34px auto -10px; display:flex; align-items:center; gap:10px;
      padding:12px 18px; border:2px dashed var(--vermillion); border-radius:3px; background:var(--paper-2); color:var(--ink); font-size:15px; }
    .promo-strip mat-icon{ color:var(--vermillion); flex-shrink:0; }
    .promo-strip b{ color:var(--vermillion); }
    .cycle-row{ display:flex; justify-content:center; margin:34px 0 -12px; }
    .cycle-note{ font-family:'Spline Sans Mono',monospace; font-size:12.5px; color:var(--ink-3); margin:6px 0 0; }
    .plan.featured .cycle-note{ color:#d9cfbf; }
    .was-price{ font-family:'Spline Sans Mono',monospace; font-size:13px; color:var(--ink-3); margin:-4px 0 2px; }
    .was-price s{ text-decoration-color:var(--vermillion); text-decoration-thickness:2px; }
    .plan.featured .was-price{ color:#d9cfbf; }
    .plan li.upgrade span{ display:flex; flex-direction:column; line-height:1.25; }
    .plan li.upgrade s{ font-size:12.5px; color:var(--ink-3); text-decoration-color:var(--vermillion); text-decoration-thickness:2px; }
    .plan li.upgrade b{ color:var(--ink); }
    .plan.featured li.upgrade s{ color:#b8ad9d; }
    .plan.featured li.upgrade b{ color:var(--band-text); }
    .plan-price{ display:flex; align-items:baseline; gap:3px; font-family:'Fraunces',serif; }
    .plan-price .cur{ font-size:20px; font-weight:600; color:var(--primary-text); }
    .plan.featured .plan-price .cur{ color:var(--ochre); }
    .plan-price .num{ font-size:60px; font-weight:800; letter-spacing:-3px; }
    .plan-price .per{ font-family:'Spline Sans Mono',monospace; font-size:13px; color:var(--ink-3); }
    .plan-rule{ border-top:2px dashed var(--line); margin:22px 0; }
    .plan.featured .plan-rule{ border-color:rgba(243,237,225,.25); }
    .plan ul{ list-style:none; padding:0; margin:0 0 28px; display:flex; flex-direction:column; gap:13px; flex:1; }
    .plan li{ display:flex; align-items:center; gap:11px; font-size:15px; color:var(--ink-2); }
    .plan.featured li{ color:#d9cfbf; }
    .plan li mat-icon{ color:var(--money); font-size:20px; width:20px; height:20px; flex-shrink:0; }
    .plan.featured li mat-icon{ color:#3ec98a; }
    .plan-cta{ justify-content:center; }
    .plan.featured .plan-cta.btn-solid{ background:var(--vermillion); border-color:var(--band-text);
      box-shadow:4px 4px 0 var(--vermillion-d); }
    .plan .plan-cta.btn-outline:hover{ background:var(--ink); color:var(--paper); }


    .faq{ max-width:1200px; margin:0 auto; padding:20px 28px 110px; display:grid;
      grid-template-columns:minmax(260px,.8fr) minmax(0,1.2fr); gap:72px; align-items:start;
      scroll-margin-top:92px; }
    .faq .section-head{ max-width:none; margin:0; padding:0; }
    .faq-list{ min-width:0; border-top:2px solid var(--ink); }
    .faq-item{ border-bottom:2px solid var(--ink); }
    .faq-item summary{ position:relative; list-style:none; cursor:pointer; padding:24px 52px 24px 0;
      font-family:'Fraunces',serif; font-size:20px; font-weight:700; line-height:1.25;
      color:var(--ink); transition:color .18s; }
    .faq-item summary::-webkit-details-marker{ display:none; }
    .faq-item summary::after{ content:'+'; position:absolute; top:50%; right:8px; transform:translateY(-50%);
      display:grid; place-items:center; width:30px; height:30px; border:2px solid var(--ink);
      background:var(--surface); color:var(--ink); font-family:'Spline Sans Mono',monospace;
      font-size:21px; line-height:1; box-shadow:2px 2px 0 var(--hard); transition:transform .18s, background .18s; }
    .faq-item summary:hover{ color:var(--primary-text); }
    .faq-item[open] summary::after{ content:'−'; transform:translateY(-50%) rotate(180deg);
      background:var(--vermillion); color:#fff; }
    .faq-item p{ max-width:640px; margin:0; padding:0 52px 24px 0; color:var(--ink-2);
      font-size:16px; line-height:1.65; }


    .cta-band{ padding:0 28px 100px; }
    .cta-inner{ max-width:1080px; margin:0 auto; text-align:center; color:#fff; padding:72px 32px;
      border:2px solid var(--ink); border-radius:4px; position:relative; overflow:hidden;
      background:var(--vermillion); box-shadow:14px 14px 0 var(--hard); }
    .cta-inner::before{ content:''; position:absolute; inset:0; opacity:.5; pointer-events:none;
      background:radial-gradient(420px 220px at 50% -30%, rgba(255,255,255,.4), transparent); }
    .cta-kicker{ position:relative; font-family:'Spline Sans Mono',monospace; font-size:13px; letter-spacing:2px;
      text-transform:uppercase; color:#ffe6db; }
    .cta-inner h2{ position:relative; font-family:'Fraunces',serif; font-weight:800; font-size:clamp(30px,4.5vw,48px);
      letter-spacing:-1.5px; margin:16px 0 12px; }
    .cta-inner p{ position:relative; font-size:18px; color:#ffe1d7; margin:0 0 30px; }
    .cta-btn{ position:relative; background:var(--paper); color:var(--ink); border-color:var(--ink);
      box-shadow:5px 5px 0 var(--hard); }
    .cta-btn:hover{ transform:translate(-2px,-2px); box-shadow:7px 7px 0 var(--hard); }


    .footer{ background:var(--band); color:#b3a795; padding:64px 28px 30px; border-top:2px solid var(--band); }
    .footer-inner{ max-width:1200px; margin:0 auto; display:grid; grid-template-columns:1.7fr 1fr 1fr 1fr; gap:36px; }
    .footer-brand .brand{ color:var(--band-text); margin-bottom:14px; }
    .footer-brand .brand-name em{ color:var(--vermillion); }
    .footer-brand p{ margin:0; font-size:14.5px; max-width:280px; line-height:1.6; }
    .footer-col h4{ font-family:'Spline Sans Mono',monospace; color:var(--band-text); font-size:12.5px;
      text-transform:uppercase; letter-spacing:1px; margin:0 0 18px; }
    .footer-col a{ display:block; color:#b3a795; font-size:14.5px; margin-bottom:11px; transition:color .18s; }
    .footer-col a:hover{ color:var(--vermillion); }
    .footer-link{ display:block; background:none; border:0; padding:0; font:inherit; color:#b3a795; font-size:14.5px;
      margin-bottom:11px; cursor:pointer; text-align:left; transition:color .18s; }
    .footer-link:hover{ color:var(--vermillion); }
    .footer-bottom{ max-width:1200px; margin:46px auto 0; padding-top:24px; display:flex; justify-content:space-between;
      gap:12px; flex-wrap:wrap; border-top:2px solid rgba(243,237,225,.12);
      font-family:'Spline Sans Mono',monospace; font-size:12.5px; color:#8a7d6e; }


    .reveal{ opacity:0; transform:translateY(22px); animation:reveal .7s cubic-bezier(.2,.8,.2,1) forwards; }
    @keyframes reveal{ to{ opacity:1; transform:none; } }


    @media (max-width:980px){
      .hero-inner{ grid-template-columns:1fr; gap:56px; padding:54px 24px 72px; }
      .feature-grid{ grid-template-columns:1fr 1fr; }
      .strip-inner{ grid-template-columns:1fr 1fr; gap:20px; }
      .plan-grid{ grid-template-columns:1fr; max-width:480px; }
      .faq{ grid-template-columns:1fr; gap:38px; }
      .faq .section-head p{ max-width:620px; }
      .footer-inner{ grid-template-columns:1fr 1fr; }
    }
    @media (max-width:640px){
      .nav-links{ display:none; }
      .nav-inner{ padding:14px 16px; gap:12px; }
      .nav-cta .btn-solid{ display:none; }
      .nav-cta{ gap:14px; }
      .hero h1{ letter-spacing:-1px; }
      .hero-stats{ gap:22px; }
      .feature-grid{ grid-template-columns:1fr; }
      .strip-inner{ grid-template-columns:1fr; }
      .feature{ border-right:2px solid var(--ink); }
      .faq{ padding:8px 24px 82px; gap:30px; }
      .faq-item summary{ padding:21px 48px 21px 0; font-size:18px; }
      .faq-item p{ padding:0 0 22px; }
      .footer-inner{ grid-template-columns:1fr 1fr; }
      .footer-bottom{ justify-content:center; text-align:center; }
      .cta-inner{ box-shadow:8px 8px 0 var(--hard); padding:54px 22px; }
    }


    @media (prefers-reduced-motion:reduce){
      .ticker-track, .stamp, .blip{ animation:none; }
      .reveal{ opacity:1; transform:none; animation:none; }
      .btn, .plan, .receipt, .cta-btn{ transition:none; }
    }
  `]
})
export class LandingComponent {
  readonly themeService = inject(ThemeService);
  readonly analytics = inject(AnalyticsService);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const pricing = document.getElementById('planos');
      if (!pricing || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          this.analytics.track('pricing_viewed');
          observer.disconnect();
        }
      }, { threshold: 0.4 });
      observer.observe(pricing);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  trackCta(position: string, plan?: string): void {
    this.analytics.track(
      'landing_cta',
      plan ? { position, plan, billing_cycle: this.cycle().toLowerCase() } : { position },
    );
  }

  readonly cycle = signal<BillingCycle>('MONTHLY');
  readonly freeMonths = FREE_MONTHS;
  readonly extraUser = EXTRA_USER_MONTHLY_PRICE;
  readonly brl = brl;
  readonly yearly = yearlyPrice;

  setCycle(cycle: BillingCycle): void {
    if (this.cycle() === cycle) return;
    this.cycle.set(cycle);
    this.analytics.track('pricing_cycle_toggled', { billing_cycle: cycle.toLowerCase() });
  }

  equivalent(monthly: number): number {
    return monthlyEquivalent(yearlyPrice(monthly));
  }

  badge(plan: { price: number; oldPrice: number | null }): string {
    if (this.cycle() === 'YEARLY') return `Mais popular · ${FREE_MONTHS} meses grátis`;
    return plan.oldPrice ? `Mais popular · R$ ${plan.oldPrice - plan.price} off` : 'Mais popular';
  }

  onFaqToggle(event: Event, index: number): void {
    if ((event.target as HTMLDetailsElement).open) {
      this.analytics.track('faq_opened', { question_index: index + 1 });
    }
  }
  year = new Date().getFullYear();
  faqs = FAQ_ITEMS;

  features = [
    { icon: 'storefront', title: 'Frente de caixa ágil', desc: 'Venda por código de barras ou busca, divida o pagamento entre dinheiro, Pix, cartão e fiado, com troco automático e cupom para impressora matricial ou térmica.' },
    { icon: 'delivery_dining', title: 'Delivery pelo WhatsApp', desc: 'Sua loja ganha um cardápio online. O cliente monta o pedido no celular, ele chega no seu WhatsApp e, ao concluir, vira venda no caixa com baixa no estoque.' },
    { icon: 'receipt_long', title: 'NFC-e direto na SEFAZ', desc: 'Emita cupom fiscal com o seu certificado A1, CPF na nota e contingência offline. Só liga quem precisa: pessoa física vende sem nota.' },
    { icon: 'inventory_2', title: 'Controle de estoque', desc: 'Baixa automática a cada venda, alerta de produtos em falta e dados fiscais (NCM, CFOP) por produto.' },
    { icon: 'upload_file', title: 'Importação por planilha', desc: 'Traga seu catálogo de um arquivo CSV ou Excel, revise e corrija antes de salvar. Até 50 mil produtos de uma vez.' },
    { icon: 'account_balance_wallet', title: 'Crediário e devedores', desc: 'Registre fiados e acompanhe quem precisa pagar, sem caderninho. Incluído em todos os planos.' },
    { icon: 'bar_chart', title: 'Relatórios com lucro', desc: 'Faturamento, custo e lucro por período. Abra qualquer venda para ver o comprovante e a nota fiscal.' },
    { icon: 'groups', title: 'Equipe com permissões', desc: 'Cada operador com seu acesso; o administrador cadastra, desativa e gerencia toda a equipe.' },
    { icon: 'verified_user', title: 'Segurança em dois fatores', desc: 'Login com app autenticador e códigos de recuperação. Tudo na nuvem, com backup automático.' },
  ];

  plans = [
    {
      name: 'Starter', price: PLAN_MONTHLY_PRICE['starter'], oldPrice: null as number | null, featured: false,
      upgrades: [{ was: 'Até 300 vendas/mês', now: 'Vendas ilimitadas' }, { was: 'Até 200 produtos', now: `Até ${productsLabel('starter')}` }],
      items: [`${operatorsLabel('starter')} de caixa`, 'Crediário e devedores', 'Relatórios essenciais'],
    },
    {
      name: 'Pro', price: PLAN_MONTHLY_PRICE['pro'], oldPrice: 199 as number | null, featured: true,
      upgrades: [{ was: 'Até 1.000 vendas/mês', now: 'Vendas ilimitadas' }, { was: 'Até 500 produtos', now: `Até ${productsLabel('pro')}` }],
      items: [`${operatorsLabel('pro')} de caixa`, 'Crediário e devedores', 'Suporte prioritário'],
    },
    {
      name: 'Enterprise', price: PLAN_MONTHLY_PRICE['enterprise'], oldPrice: null as number | null, featured: false,
      upgrades: [{ was: 'Até 5.000 vendas/mês', now: 'Vendas ilimitadas' }, { was: 'Até 2.000 produtos', now: 'Produtos ilimitados' }],
      items: [`${operatorsLabel('enterprise')} de caixa`, 'Crediário e devedores', 'Suporte prioritário'],
    },
  ];

  pad(n: number): string {
    return n.toString().padStart(2, '0');
  }

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
