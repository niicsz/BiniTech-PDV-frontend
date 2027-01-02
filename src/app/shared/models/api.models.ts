import { ProductUnit } from '../utils/quantity';

export type { ProductUnit } from '../utils/quantity';

export interface ProductDTO {
  id?: string;
  barcode?: string;
  description?: string;
  price?: number;
  costPrice?: number;
  stockQuantity?: number;
  unit?: ProductUnit;
  active?: boolean;
  category?: string;
  ncm?: string | null;
  cfop?: string | null;
  csosn?: string | null;
  classTrib?: string | null;
  simplesActivity?: string | null;
  deliveryVisible?: boolean;
  preorder?: boolean;
  imageUrl?: string | null;
  userId?: string;
}

export interface CreateProductDTO {
  barcode: string;
  description: string;
  price: number;
  costPrice: number;
  stockQuantity: number;
  unit?: ProductUnit;
  category: string;
  ncm?: string | null;
  cfop?: string | null;
  csosn?: string | null;
  classTrib?: string | null;
  simplesActivity?: string | null;
  active?: boolean;
  deliveryVisible?: boolean;
  preorder?: boolean;
}

export interface CreditPaymentDTO {
  amount: number;
  method?: PaymentMethodEnum;
  receivedAt?: string;
  receivedByName?: string;
}

export interface SaleDTO {
  id?: string;
  items?: SaleItemDTO[];
  payments?: PaymentDTO[];
  totalAmount?: number;
  totalCost?: number;
  totalPaid?: number;
  change?: number;
  timestamp?: string;
  userId?: string;
  customerName?: string;
  customerPhone?: string;
  customerCpf?: string;
  customerId?: string;
  openCredit?: number;
  creditPayments?: CreditPaymentDTO[];
  paid?: boolean;
  status?: SaleStatus;
  returnedAmount?: number;
  returnedCost?: number;
  returns?: SaleReturnDTO[];
  itemsTotal?: number;
  discount?: number;
  surcharge?: number;
  cashSessionId?: string;
  preSaleId?: string;
  offline?: boolean;
  promotionDiscount?: number;
  approvedBy?: string;
  creditApprovedBy?: string;
  reviewReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export type SaleStatus = 'COMPLETED' | 'PARTIALLY_RETURNED' | 'RETURNED';

export type RefundMethod = 'CASH' | 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'DEBT_DEDUCTION' | 'STORE_CREDIT';

export interface SaleReturnDTO {
  id?: string;
  timestamp?: string;
  userId?: string;
  items?: SaleItemDTO[];
  refundAmount?: number;
  refundCost?: number;
  refundMethod?: RefundMethod;
  reason?: string;
  restocked?: boolean;
  storeCredit?: number;
  customerId?: string;
}

export interface CreateSaleReturnDTO {
  items: CreateSaleItemDTO[];
  refundMethod: RefundMethod;
  reason?: string;
  restock: boolean;
  customerId?: string;
}

export interface ProductSalesSummaryDTO {
  productId?: string;
  productDescription?: string;
  quantity?: number;
  unit?: ProductUnit;
  totalAmount?: number;
  averagePrice?: number;
}

export interface SaleItemDTO {
  productId?: string;
  productDescription?: string;
  quantity?: number;
  unit?: ProductUnit;
  unitPrice?: number;
  costPrice?: number;
  subtotal?: number;
  discount?: number;
  surcharge?: number;
  regularPrice?: number;
  promotionDiscount?: number;
  promotionId?: string;
  promotionName?: string;
}

export interface CreateSaleDTO {
  items: CreateSaleItemDTO[];
  payments: PaymentDTO[];
  customerName?: string;
  customerPhone?: string;
  customerCpf?: string;
  skipStockValidation?: boolean;
  discount?: number;
  surcharge?: number;
  preSaleId?: string;
  clientSaleId?: string;
  offlineAt?: string;
  approvalId?: string;
  creditApprovalId?: string;
  customerId?: string;
}

export interface CreateSaleItemDTO {
  productId: string;
  quantity: number;
  unitPrice?: number;
  promotionId?: string;
  promotionDiscount?: number;
}

export interface PaymentDTO {
  method: PaymentMethodEnum;
  amount: number;
}

export type PaymentMethodEnum = 'CASH' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'PIX' | 'CREDIARIO' | 'STORE_CREDIT';

export interface ErrorDTO {
  code?: string;
  message?: string;
  timestamp?: string;
}

export interface LoginRequest {
  username: string;
  password: string;
  tenantId?: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
  role: 'ADMIN' | 'OPERATOR';
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  username: string;
  role: string;
  tenantId?: string;
  twoFactorRequired?: boolean;
  challengeToken?: string;
  challengeExpiresAt?: string;
}

export interface TwoFactorStatus {
  enabled: boolean;
  lockedUntil?: string | null;
  recoveryCodesRemaining?: number;
}

export interface TwoFactorRecoveryCodes {
  recoveryCodes: string[];
}

export interface TwoFactorSetup {
  secret?: string;
  otpauthUri: string;
  algorithm: string;
  digits: number;
  period: number;
}

export interface TwoFactorError {
  code?: string;
  message?: string;
  remainingAttempts?: number | null;
  lockedUntil?: string | null;
}

export type CashSessionStatus = 'OPEN' | 'CLOSED';

export type CashMovementType = 'SUPPLY' | 'WITHDRAWAL';

export interface CashMovementDTO {
  id: string;
  type: CashMovementType;
  amount: number;
  reason?: string;
  userId?: string;
  timestamp?: string;
}

export interface PaymentTotalDTO {
  method: PaymentMethodEnum;
  amount: number;
}

export type SaleChannel = 'COUNTER' | 'DELIVERY';

export interface SalesChannelTotalDTO {
  channel: SaleChannel;
  salesCount: number;
  salesTotal: number;
}

export interface CashSessionSummaryDTO {
  salesCount: number;
  salesTotal: number;
  discountTotal: number;
  surchargeTotal: number;
  receivedByMethod: PaymentTotalDTO[];
  creditReceived?: PaymentTotalDTO[];
  channels?: SalesChannelTotalDTO[];
  cashSales: number;
  cashRefunds: number;
  supplies: number;
  withdrawals: number;
  expectedCash: number;
}

export interface CashSessionDTO {
  id: string;
  userId?: string;
  operatorName?: string;
  status: CashSessionStatus;
  openedAt?: string;
  openingAmount: number;
  movements: CashMovementDTO[];
  closedAt?: string;
  closedByUserId?: string;
  countedAmount?: number | null;
  difference?: number | null;
  notes?: string;
  summary?: CashSessionSummaryDTO;
  pendingDeliveryOrders?: number;
}

export type PreSaleStatus = 'OPEN' | 'PAID' | 'CANCELLED';

export interface PreSaleItemDTO {
  productId: string;
  description: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface PreSaleDTO {
  id: string;
  number: number;
  status: PreSaleStatus;
  items: PreSaleItemDTO[];
  total: number;
  notes?: string;
  attendantName?: string;
  saleId?: string;
  createdAt?: string;
  closedAt?: string;
}

export interface CreatePreSaleDTO {
  items: CreateSaleItemDTO[];
  notes?: string;
}

export type ScaleLabelValue = 'PRICE' | 'WEIGHT';

export interface ScaleSettingsDTO {
  enabled: boolean;
  codeLength: number;
  valueType: ScaleLabelValue;
}

export interface ScaleLabelMatchDTO {
  product: ProductDTO;
  quantity: number;
  valueType: ScaleLabelValue;
  labelValue: number;
}
