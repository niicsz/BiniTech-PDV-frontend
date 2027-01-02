import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ApprovalAnswer, ManagerApprovalService } from '../../../approvals/manager-approval.service';
import { PaymentConfirmation, PaymentModalComponent } from './payment-modal.component';

describe('PaymentModalComponent', () => {
  let fixture: ComponentFixture<PaymentModalComponent>;
  let modal: PaymentModalComponent;
  let confirmed: PaymentConfirmation[];
  const approvals = {
    prompt: () => null,
    discountNeedsApproval: vi.fn(() => false),
    creditNeedsApproval: vi.fn(() => false),
    askDiscount: vi.fn(),
    askCredit: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    approvals.discountNeedsApproval.mockReturnValue(false);
    approvals.creditNeedsApproval.mockReturnValue(false);
    TestBed.configureTestingModule({
      imports: [PaymentModalComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ManagerApprovalService, useValue: approvals },
      ],
    });
    fixture = TestBed.createComponent(PaymentModalComponent);
    modal = fixture.componentInstance;
    fixture.componentRef.setInput('total', 50);
    fixture.componentRef.setInput('getPaymentLabel', (method: string) => method);
    confirmed = [];
    modal.paymentsConfirmed.subscribe(value => confirmed.push(value));
    fixture.detectChanges();
  });

  function pay(method: 'CASH' | 'PIX' | 'CREDIT_CARD' | 'CREDIARIO' | 'STORE_CREDIT', amount: number): void {
    modal.selectMethod(method);
    modal.currentAmount = amount;
    modal.addPayment();
  }

  it('calcula o troco quando o dinheiro passa do total', async () => {
    pay('CASH', 100);
    expect(modal.getRemaining()).toBe(0);
    expect(modal.getTotalChange()).toBe(50);
    await modal.confirmAll();
    expect(confirmed).toEqual([{ payments: [{ method: 'CASH', amount: 100 }], discount: 0, surcharge: 0 }]);
  });

  function identify(id: string, storeCredit: number): void {
    modal['useAccount']({ id, name: 'Ana', phone: '(11) 98888-7777', openCredit: 0, openSales: [], storeCredit });
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
  }

  it('usa o crédito do cliente e deixa o resto para outra forma', async () => {
    expect(fixture.nativeElement.textContent).not.toContain('Crédito na loja');
    identify('ana', 30);
    expect(fixture.nativeElement.textContent).toContain('Crédito na loja (R$ 30');
    modal.selectMethod('STORE_CREDIT');
    expect(modal.currentAmount).toBe(30);
    modal.currentAmount = 30.01;
    modal.addPayment();
    expect(modal.payments).toEqual([]);
    expect(modal.creditError).toContain('até R$ 30,00');
    pay('STORE_CREDIT', 30);
    expect(modal.storeCreditLeft()).toBe(0);
    pay('CASH', 50);
    expect(modal.getTotalChange()).toBe(30);
    await modal.confirmAll();
    expect(confirmed[0]).toMatchObject({
      customerId: 'ana',
      payments: [{ method: 'STORE_CREDIT', amount: 30 }, { method: 'CASH', amount: 50 }],
    });
  });

  it('não usa mais crédito do que falta pagar e tira o crédito ao trocar de cliente', () => {
    identify('ana', 80);
    pay('CASH', 20);
    modal.selectMethod('STORE_CREDIT');
    expect(modal.currentAmount).toBe(30);
    modal.addPayment();
    expect(modal.getRemaining()).toBe(0);
    identify('bia', 5);
    expect(modal.payments).toEqual([{ method: 'CASH', amount: 20 }]);
  });

  it('soma as notas tocadas e mostra o troco antes de adicionar', () => {
    modal.selectMethod('CASH');
    modal.addBill(50);
    modal.addBill(20);
    expect(modal.currentAmount).toBe(70);
    expect(modal.cashChangePreview()).toBe(20);
  });

  it('divide o pagamento sem erro de centavos', async () => {
    fixture.componentRef.setInput('total', 0.3);
    pay('PIX', 0.1);
    expect(modal.getRemaining()).toBe(0.2);
    await modal.confirmAll();
    expect(confirmed).toEqual([]);
    pay('CREDIT_CARD', 0.2);
    expect(modal.getRemaining()).toBe(0);
    await modal.confirmAll();
    expect(confirmed).toHaveLength(1);
    modal.removePayment(0);
    expect(modal.getRemaining()).toBe(0.1);
  });

  it('desconto em porcentagem diminui o total e o valor já preenchido', async () => {
    modal.selectMethod('PIX');
    modal.adjustmentMode = 'percent';
    modal.adjustmentValue = 10;
    await modal.applyAdjustment();
    expect(modal.finalTotal()).toBe(45);
    expect(modal.currentAmount).toBe(45);
  });

  it('acréscimo e taxa de serviço vão juntos na venda', async () => {
    fixture.componentRef.setInput('serviceFeePercent', 10);
    modal.adjustmentType = 'surcharge';
    modal.adjustmentValue = 3;
    await modal.applyAdjustment();
    expect(modal.finalTotal()).toBe(58);
    pay('PIX', 58);
    await modal.confirmAll();
    expect(confirmed[0].surcharge).toBe(8);
    modal.toggleServiceFee();
    expect(modal.finalTotal()).toBe(53);
  });

  it.each([
    [50, 'value'],
    [101, 'percent'],
    [-1, 'value'],
  ] as const)('recusa desconto de %s em %s', async (value, mode) => {
    modal.adjustmentMode = mode;
    modal.adjustmentValue = value;
    await modal.applyAdjustment();
    expect(modal.discount).toBe(0);
    expect(modal.adjustmentError).not.toBe('');
  });

  it('desconto acima do limite só entra com o gerente e leva a liberação na venda', async () => {
    approvals.discountNeedsApproval.mockReturnValue(true);
    approvals.askDiscount.mockResolvedValueOnce({ status: 'cancelled' } satisfies ApprovalAnswer);
    modal.adjustmentValue = 20;
    await modal.applyAdjustment();
    expect(modal.discount).toBe(0);
    expect(modal.adjustmentError).toContain('não liberado');

    approvals.askDiscount.mockResolvedValueOnce({ status: 'approved', approval: { id: 'lib-1', managerName: 'Ana' } });
    await modal.applyAdjustment();
    pay('PIX', 30);
    await modal.confirmAll();
    expect(confirmed[0]).toMatchObject({ discount: 20, approvalId: 'lib-1' });
    expect(approvals.askDiscount).toHaveBeenCalledTimes(2);
  });

  it('fiado exige nome e telefone completos', () => {
    pay('CREDIARIO', 50);
    expect(modal.payments).toEqual([]);
    expect(modal.crediarioError).toContain('nome e o telefone');
    modal.customerName = 'Maria';
    modal.onPhoneChange('1199');
    pay('CREDIARIO', 50);
    expect(modal.payments).toEqual([]);
    expect(modal.crediarioError).toContain('Telefone inválido');
  });

  it('fiado sem a liberação do gerente não fecha a venda', async () => {
    approvals.creditNeedsApproval.mockReturnValue(true);
    approvals.askCredit.mockResolvedValueOnce({ status: 'offline' } satisfies ApprovalAnswer);
    modal.customerName = 'Maria';
    modal.onPhoneChange('11999998888');
    pay('CREDIARIO', 50);
    await modal.confirmAll();
    expect(confirmed).toEqual([]);
    expect(modal.creditError).toContain('Sem internet');

    approvals.askCredit.mockResolvedValueOnce({ status: 'approved', approval: { id: 'lib-2' } });
    await modal.confirmAll();
    expect(confirmed[0]).toMatchObject({ creditApprovalId: 'lib-2', customerName: 'Maria' });
  });

  it('CPF inválido segura a venda', async () => {
    pay('PIX', 50);
    modal.onCpfChange('11111111111');
    await modal.confirmAll();
    expect(confirmed).toEqual([]);
    modal.onCpfChange('52998224725');
    await modal.confirmAll();
    expect(confirmed[0].customerCpf).toBe('52998224725');
  });

  it('busca o cliente pelo nome digitado', async () => {
    vi.useFakeTimers();
    try {
      modal.onCustomerNameChange('Maria');
      vi.advanceTimersByTime(300);
    } finally {
      vi.useRealTimers();
    }
    const requests = TestBed.inject(HttpTestingController).match(request => request.url.includes('/customers'));
    expect(requests).toHaveLength(1);
  });
});
