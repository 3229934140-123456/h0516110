export interface User {
  id: number;
  username: string;
  role: 'hq_admin' | 'store_manager' | 'cashier';
  storeId?: number;
  name: string;
  phone?: string;
  status: 'active' | 'inactive';
  createdAt: string;
  store?: Store;
}

export interface Store {
  id: number;
  name: string;
  address?: string;
  area?: string;
  manager?: string;
  phone?: string;
  status: 'open' | 'closed';
  createdAt: string;
}

export interface Product {
  id: number;
  barcode: string;
  name: string;
  category?: string;
  unit: string;
  basePrice: number;
  image?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoreProduct {
  id: number;
  storeId: number;
  productId: number;
  stock: number;
  promotionPrice?: number;
  updatedAt: string;
  product?: Product;
}

export interface Order {
  id: number;
  orderNo: string;
  storeId: number;
  cashierId: number;
  totalAmount: number;
  discountAmount: number;
  actualAmount: number;
  paymentMethod: 'cash' | 'wechat' | 'alipay' | 'card';
  customerPhone?: string;
  receiptType: 'print' | 'electronic' | 'both';
  items: OrderItem[];
  createdAt: string;
  cashier?: User;
  store?: Store;
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  cashierName?: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Transfer {
  id: number;
  transferNo: string;
  fromStoreId: number;
  toStoreId: number;
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  items: TransferItem[];
  createdAt: string;
  confirmedAt?: string;
  fromStore?: Store;
  toStore?: Store;
}

export interface TransferItem {
  id: number;
  transferId: number;
  productId: number;
  productName: string;
  quantity: number;
}

export interface Reconciliation {
  id: number;
  storeId: number;
  reconciliationDate: string;
  systemAmount: number;
  actualAmount: number;
  difference: number;
  differenceReason?: string;
  status: 'pending' | 'submitted';
  createdAt: string;
}

export interface CartItem {
  productId: number;
  productName: string;
  barcode: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  stock: number;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
}

export interface DashboardSalesData {
  totalSales: number;
  orderCount: number;
  storeSales: { storeId: number; storeName: string; sales: number; orderCount: number }[];
  hourlySales: { hour: string; sales: number }[];
}

export interface StoreRankingItem {
  rank: number;
  storeId: number;
  storeName: string;
  area: string;
  sales: number;
  orderCount: number;
  avgOrderAmount: number;
  growthRate?: number;
}

export interface ProductRankingItem {
  rank: number;
  productId: number;
  productName: string;
  category: string;
  quantity: number;
  sales: number;
}

export interface AreaTrendItem {
  date: string;
  area: string;
  sales: number;
}
