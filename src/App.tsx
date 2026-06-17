import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { ProtectedRoute } from './components/ProtectedRoute';
import HqLayout from './components/HqLayout';
import StoreLayout from './components/StoreLayout';
import { useAuthStore } from './store/useAuthStore';

import Login from './pages/Login';
import Home from './pages/Home';

import HqDashboard from './pages/hq/Dashboard';
import HqProducts from './pages/hq/Products';
import HqStores from './pages/hq/Stores';
import HqReports from './pages/hq/Reports';

import StorePos from './pages/store/Pos';
import StoreInventory from './pages/store/Inventory';
import StoreTransfer from './pages/store/Transfer';
import StoreReconciliation from './pages/store/Reconciliation';

function App() {
  const { checkAuth, user, token } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const getDefaultRoute = () => {
    if (!token || !user) {
      return <Navigate to="/login" replace />;
    }
    if (user.role === 'hq_admin') {
      return <Navigate to="/hq/dashboard" replace />;
    } else {
      return <Navigate to="/store/pos" replace />;
    }
  };

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#3b82f6',
          borderRadius: 6,
        },
      }}
    >
      <AntApp>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={getDefaultRoute()} />

            <Route
              path="/hq"
              element={
                <ProtectedRoute roles={['hq_admin']}>
                  <HqLayout />
                </ProtectedRoute>
              }
            >
              <Route path="dashboard" element={<HqDashboard />} />
              <Route path="products" element={<HqProducts />} />
              <Route path="stores" element={<HqStores />} />
              <Route path="reports" element={<HqReports />} />
              <Route path="" element={<Navigate to="dashboard" replace />} />
            </Route>

            <Route
              path="/store"
              element={
                <ProtectedRoute roles={['store_manager', 'cashier']}>
                  <StoreLayout />
                </ProtectedRoute>
              }
            >
              <Route path="pos" element={<StorePos />} />
              <Route
                path="inventory"
                element={
                  <ProtectedRoute roles={['store_manager']}>
                    <StoreInventory />
                  </ProtectedRoute>
                }
              />
              <Route
                path="transfer"
                element={
                  <ProtectedRoute roles={['store_manager']}>
                    <StoreTransfer />
                  </ProtectedRoute>
                }
              />
              <Route
                path="reconciliation"
                element={
                  <ProtectedRoute roles={['store_manager']}>
                    <StoreReconciliation />
                  </ProtectedRoute>
                }
              />
              <Route path="" element={<Navigate to="pos" replace />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </AntApp>
    </ConfigProvider>
  );
}

export default App;
