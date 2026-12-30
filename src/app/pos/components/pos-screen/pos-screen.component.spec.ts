import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ManagerApprovalService } from '../../../approvals/manager-approval.service';
import { CashSessionDTO, ProductDTO } from '../../../shared/models/api.models';
import { PixFeatureService } from '../../../pix/pix-feature.service';
import { ProductService } from '../../services/product.service';
import { OfflineSaleQueueService } from '../../services/offline-sale-queue.service';
import { PosScreenComponent } from './pos-screen.component';
import { of } from 'rxjs';

const coffee: ProductDTO = { id: 'p1', barcode: '789', description: 'Café', price: 10, stockQuantity: 5, unit: 'UN' };
const cheese: ProductDTO = { id: 'p2', barcode: '456', description: 'Queijo', price: 39.9, stockQuantity: 3, unit: 'KG' };
const payInCash = { payments: [{ method: 'CASH' as const, amount: 20 }], discount: 0, surcharge: 0 };

describe('PosScreenComponent', () => {
  let fixture: ComponentFixture<PosScreenComponent>;
  let pos: PosScreenComponent;
  let http: HttpTestingController;
  const approvals = {
    prompt: () => null,
    removalNeedsApproval: () => false,
    confirmRemoval: vi.fn(async () => true),
  };

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    approvals.confirmRemoval.mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [PosScreenComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ManagerApprovalService, useValue: approvals },
      ],
    });
    TestBed.overrideComponent(PosScreenComponent, { set: { template: '', imports: [] } });
    vi.spyOn(TestBed.inject(ProductService), 'listAllPages').mockReturnValue(of([{ ...coffee }, { ...cheese }]));
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PosScreenComponent);
    pos = fixture.componentInstance;
    pos.cashSession = { id: 'turno' } as CashSessionDTO;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  function scan(code: string): void {
    pos.barcodeValue = code;
    pos.onBarcodeSubmit();
  }

  function createSale() {
    return http.expectOne(request => request.method === 'POST' && request.url === '/api/sales');
  }

  it('ler o mesmo código duas vezes soma na mesma linha', () => {
    scan('789');
    scan('789');
    expect(pos.cart).toHaveLength(1);
    expect(pos.cart[0].quantity).toBe(2);
    expect(pos.total).toBe(20);
    expect(pos.barcodeValue).toBe('');
  });

  it('produto vendido por quilo pede o peso', () => {
    scan('456');
    expect(pos.showQuantityModal).toBe(true);
    expect(pos.cart).toEqual([]);
    pos.addToCart(cheese, 0.35);
    expect(pos.total).toBe(13.97);
  });

  it('acima do estoque pergunta antes de vender e marca a venda', () => {
    pos.addToCart(coffee, 6);
    expect(pos.showOutOfStockModal).toBe(true);
    expect(pos.cart).toEqual([]);
    pos.confirmSellWithoutStock();
    expect(pos.total).toBe(60);
    pos.onPaymentsConfirmed(payInCash);
    expect(createSale().request.body).toMatchObject({ skipStockValidation: true });
  });

  it('código desconhecido procura na API e avisa quando não acha', () => {
    scan('000111');
    http.expectOne(request => request.url.includes('000111')).flush(null, { status: 404, statusText: 'Not Found' });
    expect(pos.statusMessage).toContain('Produto não encontrado');
    expect(pos.cart).toEqual([]);
  });

  it('item só sai do carrinho quando a remoção é liberada', async () => {
    scan('789');
    approvals.confirmRemoval.mockResolvedValueOnce(false);
    await pos.removeItem(0);
    expect(pos.cart).toHaveLength(1);
    await pos.removeItem(0);
    expect(pos.cart).toEqual([]);
    expect(pos.total).toBe(0);
  });

  it('não abre o pagamento com o carrinho vazio nem com o caixa fechado', () => {
    pos.startPayment('CASH');
    expect(pos.showPaymentModal).toBe(false);
    scan('789');
    pos.cashSession = null;
    pos.startPayment('CASH');
    expect(pos.showPaymentModal).toBe(false);
  });

  it('confirmar duas vezes manda uma venda só, com identificador próprio', () => {
    scan('789');
    scan('789');
    pos.onPaymentsConfirmed(payInCash);
    pos.onPaymentsConfirmed(payInCash);
    const sale = createSale();
    expect(sale.request.body.items).toEqual([{ productId: 'p1', quantity: 2, unitPrice: 10 }]);
    expect(sale.request.body.clientSaleId).toBeTruthy();
    sale.flush({ id: 'v1', totalAmount: 20, items: [], payments: payInCash.payments });
    expect(pos.cart).toEqual([]);
    expect(pos.showReceiptModal).toBe(true);
    expect(pos.paymentProcessing).toBe(false);
  });

  it('venda recusada mantém o carrinho e mostra o motivo', () => {
    scan('789');
    pos.onPaymentsConfirmed(payInCash);
    createSale().flush({ message: 'Estoque insuficiente' }, { status: 422, statusText: 'Unprocessable' });
    expect(pos.cart).toHaveLength(1);
    expect(pos.paymentErrorMessage).toBe('Estoque insuficiente');
    expect(TestBed.inject(OfflineSaleQueueService).waiting()).toEqual([]);
  });

  it('conexão perdida guarda a venda neste aparelho e baixa o estoque local', () => {
    const queue = TestBed.inject(OfflineSaleQueueService);
    const enqueue = vi.spyOn(queue, 'enqueue').mockReturnValue(true);
    scan('789');
    pos.onPaymentsConfirmed(payInCash);
    const sale = createSale();
    sale.error(new ProgressEvent('error'));
    expect(enqueue).toHaveBeenCalledOnce();
    expect(enqueue.mock.calls[0][1].clientSaleId).toBe(sale.request.body.clientSaleId);
    expect(pos.offlineSale).toBe(true);
    expect(pos.cart).toEqual([]);
    expect(pos.allProducts[0].stockQuantity).toBe(4);
  });

  it('sem espaço para guardar a venda, o carrinho continua na tela', () => {
    vi.spyOn(TestBed.inject(OfflineSaleQueueService), 'enqueue').mockReturnValue(false);
    scan('789');
    pos.onPaymentsConfirmed(payInCash);
    createSale().error(new ProgressEvent('error'));
    expect(pos.cart).toHaveLength(1);
    expect(pos.paymentErrorMessage).toContain('sem espaço');
  });

  it('com o Pix integrado gera a cobrança em vez de registrar a venda', () => {
    vi.spyOn(TestBed.inject(PixFeatureService), 'active').mockReturnValue(true);
    scan('789');
    pos.onPaymentsConfirmed({ ...payInCash, payments: [{ method: 'PIX', amount: 10 }] });
    http.expectNone(request => request.method === 'POST' && request.url === '/api/sales');
    expect(http.match(request => request.method === 'POST' && request.url.includes('/pix'))).toHaveLength(1);
  });
});
