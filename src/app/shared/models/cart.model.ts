import { ProductUnit } from '../utils/quantity';

export interface CartItem {
  productId: string;
  barcode: string;
  description: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  stockQuantity?: number;
  unit?: ProductUnit;
  regularPrice?: number;
  promotionDiscount?: number;
  promotionId?: string;
  promotionName?: string;
}
