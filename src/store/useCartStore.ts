import { create } from 'zustand';
import { CartItem } from '../../shared/types';

interface CartState {
  items: CartItem[];
  customerPhone: string;
  receiptType: 'print' | 'electronic' | 'both';
  addItem: (item: Omit<CartItem, 'subtotal'>) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
  setCustomerPhone: (phone: string) => void;
  setReceiptType: (type: 'print' | 'electronic' | 'both') => void;
  getTotalAmount: () => number;
  getTotalQuantity: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  customerPhone: '',
  receiptType: 'print',

  addItem: (item) => {
    set((state) => {
      const existing = state.items.find((i) => i.productId === item.productId);
      if (existing) {
        const newQuantity = Math.min(existing.quantity + item.quantity, item.stock);
        return {
          items: state.items.map((i) =>
            i.productId === item.productId
              ? { ...i, quantity: newQuantity, subtotal: i.unitPrice * newQuantity }
              : i
          ),
        };
      }
      return {
        items: [...state.items, { ...item, subtotal: item.unitPrice * item.quantity }],
      };
    });
  },

  updateQuantity: (productId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(productId);
      return;
    }
    set((state) => ({
      items: state.items.map((i) =>
        i.productId === productId
          ? { ...i, quantity, subtotal: i.unitPrice * quantity }
          : i
      ),
    }));
  },

  removeItem: (productId) => {
    set((state) => ({
      items: state.items.filter((i) => i.productId !== productId),
    }));
  },

  clearCart: () => {
    set({ items: [], customerPhone: '', receiptType: 'print' });
  },

  setCustomerPhone: (phone) => {
    set({ customerPhone: phone });
  },

  setReceiptType: (type) => {
    set({ receiptType: type });
  },

  getTotalAmount: () => {
    return get().items.reduce((sum, item) => sum + item.subtotal, 0);
  },

  getTotalQuantity: () => {
    return get().items.reduce((sum, item) => sum + item.quantity, 0);
  },
}));
