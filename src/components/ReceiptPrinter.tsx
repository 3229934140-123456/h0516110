import React from 'react';
import { Button } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { Order } from '../../shared/types';

interface ReceiptPrinterProps {
  order: Order;
  onPrinted?: () => void;
}

const ReceiptPrinter: React.FC<ReceiptPrinterProps> = ({ order, onPrinted }) => {
  const handlePrint = () => {
    const printWindow = window.open('', '_blank', 'width=300,height=600');
    if (!printWindow) return;

    const receiptContent = `
      <html>
        <head>
          <title>购物小票</title>
          <style>
            body { 
              font-family: 'Microsoft YaHei', 'SimHei', sans-serif; 
              font-size: 12px; 
              padding: 10px; 
              width: 280px;
              margin: 0 auto;
            }
            .header { text-align: center; margin-bottom: 10px; }
            .store-name { font-size: 16px; font-weight: bold; margin-bottom: 5px; }
            .divider { 
              border-top: 1px dashed #000; 
              margin: 8px 0; 
            }
            .item { 
              display: flex; 
              justify-content: space-between; 
              margin: 4px 0; 
              line-height: 1.5;
            }
            .item-name { flex: 1; margin-right: 10px; }
            .item-price { white-space: nowrap; }
            .item-detail { 
              display: flex; 
              justify-content: space-between; 
              font-size: 11px;
              color: #666;
              margin-bottom: 4px;
            }
            .total { 
              font-weight: bold; 
              font-size: 14px; 
              margin-top: 8px;
            }
            .footer { 
              text-align: center; 
              margin-top: 15px; 
              font-size: 11px; 
              color: #666;
            }
            .qrcode {
              text-align: center;
              margin: 10px 0;
            }
            .barcode {
              text-align: center;
              font-family: 'Courier New', monospace;
              letter-spacing: 2px;
              font-size: 14px;
              margin: 5px 0;
            }
            @media print {
              body { margin: 0; padding: 10px; }
              @page { margin: 0; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="store-name">${order.storeName || order.store?.name || '门店'}</div>
            ${order.storeAddress || order.store?.address ? `<div style="font-size: 11px; color: #666;">${order.storeAddress || order.store?.address}</div>` : ''}
            ${order.storePhone || order.store?.phone ? `<div style="font-size: 11px; color: #666;">电话: ${order.storePhone || order.store?.phone}</div>` : ''}
            <div class="divider"></div>
            <div style="text-align: left;">
              <div>小票号: ${order.orderNo}</div>
              <div>时间: ${new Date(order.createdAt).toLocaleString('zh-CN')}</div>
              <div>收银员: ${order.cashierName || order.cashier?.name || ''}</div>
              ${order.customerPhone ? `<div>会员: ${order.customerPhone}</div>` : ''}
            </div>
          </div>
          <div class="divider"></div>
          <div style="display: flex; justify-content: space-between; font-weight: bold; border-bottom: 1px dashed #000; padding-bottom: 5px;">
            <span>商品</span>
            <span>金额</span>
          </div>
          ${order.items.map((item) => `
            <div class="item">
              <span class="item-name">${item.productName}</span>
              <span class="item-price">¥${item.subtotal.toFixed(2)}</span>
            </div>
            <div class="item-detail">
              <span></span>
              <span>¥${item.unitPrice.toFixed(2)} × ${item.quantity}</span>
            </div>
          `).join('')}
          <div class="divider"></div>
          <div class="item total">
            <span>商品数量:</span>
            <span>${order.items.reduce((sum, item) => sum + item.quantity, 0)} 件</span>
          </div>
          <div class="item total">
            <span>合计:</span>
            <span style="color: #d32f2f;">¥${order.totalAmount.toFixed(2)}</span>
          </div>
          ${order.discountAmount > 0 ? `
            <div class="item">
              <span>优惠:</span>
              <span style="color: #388e3c;">-¥${order.discountAmount.toFixed(2)}</span>
            </div>
          ` : ''}
          <div class="item">
            <span>实收:</span>
            <span style="color: #d32f2f; font-weight: bold;">¥${order.actualAmount.toFixed(2)}</span>
          </div>
          <div class="item">
            <span>支付方式:</span>
            <span>${order.paymentMethod === 'cash' ? '现金' : order.paymentMethod === 'wechat' ? '微信支付' : order.paymentMethod === 'alipay' ? '支付宝' : '银行卡'}</span>
          </div>
          <div class="divider"></div>
          ${order.orderNo ? `
            <div class="barcode">*${order.orderNo}*</div>
          ` : ''}
          <div class="footer">
            <div>感谢您的光临！</div>
            <div>请妥善保管好您的购物凭证</div>
            <div style="margin-top: 5px;">如需退换货，请出示本小票</div>
            <div style="margin-top: 3px;">${new Date(order.createdAt).toLocaleString('zh-CN')}</div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(receiptContent);
    printWindow.document.close();

    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
        onPrinted?.();
      }, 500);
    };
  };

  return (
    <Button
      icon={<PrinterOutlined />}
      onClick={handlePrint}
      className="bg-blue-600 hover:bg-blue-700 text-white"
    >
      打印小票
    </Button>
  );
};

export default ReceiptPrinter;
