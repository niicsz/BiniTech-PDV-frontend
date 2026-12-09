import { Component, DestroyRef, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AnalyticsService } from './core/analytics.service';

@Component({
  selector: 'app-landing-stories',
  standalone: true,
  imports: [RouterLink, MatIconModule],
  template: `
    <section class="stories" id="resumo-em-video" aria-labelledby="stories-heading">
      <div class="stories-inner">
        <div class="stories-video">
          <video #video poster="media/stories-binitech-4x5.jpg" width="864" height="1080"
                 [muted]="true" loop playsinline preload="none"
                 aria-label="Vídeo de 23 segundos: fiado no caixa, estoque que baixa sozinho, pedido do WhatsApp que vira venda e plano a partir de R$ 99 por mês"></video>
        </div>
        <div class="stories-copy">
          <span class="kicker">[ resumo em vídeo ]</span>
          <h2 id="stories-heading">O que muda no<br /> caixa da sua loja</h2>
          <ul class="stories-list">
            <li><b>Fiado no caixa:</b> a venda fiada fica registrada e você vê quem deve e quanto.</li>
            <li><b>Estoque no automático:</b> cada venda baixa o produto e avisa o que está acabando.</li>
            <li><b>Delivery pelo WhatsApp:</b> o pedido do cardápio online vira venda no caixa.</li>
          </ul>
          <a class="cta" routerLink="/signup" (click)="track()">
            Testar 7 dias grátis <mat-icon>arrow_forward</mat-icon>
          </a>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .stories{ padding:88px 0 24px; }
    .stories-inner{ width:min(1144px, calc(100% - 56px)); margin:0 auto; display:grid; grid-template-columns:.9fr 1.1fr; gap:56px; align-items:center; }
    .kicker{ font-family:'Spline Sans Mono',monospace; font-size:13px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:var(--primary-text); }
    h2{ font-family:'Fraunces',serif; font-weight:800; font-size:clamp(34px,4.4vw,52px); line-height:1.02; letter-spacing:-1.5px; margin:12px 0 26px; color:var(--ink); text-wrap:balance; }
    .stories-list{ list-style:none; padding:0; margin:0 0 32px; display:flex; flex-direction:column; gap:16px; }
    .stories-list li{ position:relative; padding-left:30px; font-size:16.5px; line-height:1.55; color:var(--ink-2); }
    .stories-list li::before{ content:''; position:absolute; left:0; top:8px; width:14px; height:14px; background:var(--vermillion); border:2px solid var(--ink); border-radius:2px; }
    .stories-list b{ color:var(--ink); }
    .cta{ display:inline-flex; align-items:center; gap:8px; font-weight:700; font-size:16px; line-height:1; padding:16px 26px;
      background:var(--vermillion); color:#fff; border:2px solid var(--ink); border-radius:2px; text-decoration:none;
      box-shadow:4px 4px 0 var(--ink); transition:transform .18s, box-shadow .18s; }
    .cta:hover{ transform:translate(-2px,-2px); box-shadow:6px 6px 0 var(--ink); }
    .cta:focus-visible{ outline:3px solid var(--ochre); outline-offset:3px; }
    .cta mat-icon{ font-size:18px; width:18px; height:18px; }
    .stories-video{ justify-self:center; width:min(440px, 100%); border:3px solid var(--ink); border-radius:14px; overflow:hidden; background:#241a12; box-shadow:10px 10px 0 var(--ink); }
    video{ display:block; width:100%; height:auto; aspect-ratio:4/5; background:#241a12; }
    @media (max-width: 860px){ .stories-inner{ grid-template-columns:1fr; gap:36px; } .stories-video{ width:100%; order:2; box-shadow:6px 6px 0 var(--ink); } }
  `],
})
export class LandingStoriesComponent {
  private readonly analytics = inject(AnalyticsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');

  constructor() {
    afterNextRender(() => {
      const el = this.video().nativeElement;
      if (typeof IntersectionObserver === 'undefined') {
        el.src = 'media/stories-binitech-4x5.mp4';
        return;
      }
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!el.src) {
              el.src = 'media/stories-binitech-4x5.mp4';
            }
            void el.play().catch(() => undefined);
          } else if (!el.paused) {
            el.pause();
          }
        }
      }, { threshold: 0.35 });
      observer.observe(el);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  track(): void {
    this.analytics.track('landing_cta', { position: 'stories' });
  }
}
