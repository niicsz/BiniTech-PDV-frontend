import { MATRIX_COLUMNS, center, columns, formatDate, money, plain, wrap } from '../shared/receipt/matrix-receipt';
import { formatPhoneInput } from '../customers/customer-rules';
import type { DeliveryOrder, DeliveryPaymentMethod } from './delivery.service';

const PAYMENT: Record<DeliveryPaymentMethod, string> = {
  PIX: 'Pix',
  CASH: 'Dinheiro',
  CARD: 'Cartao na entrega',
};

export function buildDeliveryOrderTicket(order: DeliveryOrder, storeName?: string | null, width = MATRIX_COLUMNS): string[] {
  const rule = '-'.repeat(width);
  const doubleRule = '='.repeat(width);
  const delivery = order.fulfillment === 'DELIVERY';
  const lines: string[] = [
    doubleRule,
    center(plain(storeName || 'BiniTech PDV').toUpperCase(), width),
    center(`PEDIDO #${order.number}`, width),
    center(delivery ? 'ENTREGA' : 'RETIRADA NA LOJA', width),
    doubleRule,
    columns('Recebido em', formatDate(order.createdAt), width),
  ];
  if (order.scheduledFor) {
    lines.push(columns(delivery ? 'Entregar em' : 'Retirar em', formatDate(order.scheduledFor), width));
  }
  lines.push(rule, ...wrap(`Cliente: ${plain(order.customerName)}`, width));
  if (order.customerPhone) {
    lines.push(`Telefone: ${formatPhoneInput(order.customerPhone)}`);
  }
  if (delivery && order.address) {
    const a = order.address;
    const street = [`${plain(a.street)}, ${plain(a.number)}`, plain(a.complement)].filter(Boolean).join(' - ');
    lines.push(...wrap(`Endereco: ${street}`, width), ...wrap(`Bairro: ${plain(a.district)}`, width));
    if (a.reference) {
      lines.push(...wrap(`Ref.: ${plain(a.reference)}`, width));
    }
  }
  lines.push(rule);
  for (const item of order.items) {
    lines.push(columns(`${item.quantity}x ${plain(item.description)}`, money(item.subtotal), width));
    if (item.notes) {
      lines.push(...wrap(`Obs: ${plain(item.notes)}`, width, '   '));
    }
  }
  lines.push(rule, columns('Subtotal', money(order.subtotal), width));
  if ((order.discount ?? 0) > 0) {
    lines.push(columns(`Cupom ${plain(order.couponCode)}`.trim(), `-${money(order.discount)}`, width));
  }
  if (delivery) {
    lines.push(columns('Taxa de entrega', money(order.deliveryFee), width));
  }
  lines.push(columns('TOTAL R$', money(order.total), width), rule, paymentLine(order));
  if (order.notes) {
    lines.push(rule, ...wrap(`Obs: ${plain(order.notes)}`, width));
  }
  lines.push(doubleRule, '');
  return lines;
}

function paymentLine(order: DeliveryOrder): string {
  const label = `Pagamento: ${PAYMENT[order.paymentMethod] ?? plain(order.paymentMethod)}`;
  if (order.paidAt) return `${label} (pago)`;
  if (order.paymentMethod === 'CASH' && order.changeFor) return `${label} - troco p/ ${money(order.changeFor)}`;
  return label;
}
