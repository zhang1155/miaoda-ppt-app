import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import IntersectObserver from '@/components/common/IntersectObserver';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import { ModelProvider } from '@/contexts/ModelContext';
import { RouteGuard } from '@/components/common/RouteGuard';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import { routes } from './routes';

const App: React.FC = () => {
  return (
    <Router>
      <ErrorBoundary>
        <AuthProvider>
          <ModelProvider>
            {/* 单一 ErrorBoundary 包裹所有路由：
                避免对每个 Route 使用 key 化的 ErrorBoundary，
                key 变化会在路由切换时强制 unmount，触发与 Radix Portal
                关闭动画的 DOM 竞争，导致 removeChild 崩溃。 */}
            <ErrorBoundary>
              <RouteGuard>
                <IntersectObserver />
                <div className="flex flex-col min-h-screen dark">
                  <main className="flex-grow">
                    <Routes>
                      {routes.map((route, index) => (
                        <Route key={index} path={route.path} element={route.element} />
                      ))}
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </main>
                </div>
                <Toaster position="top-right" theme="dark" richColors />
              </RouteGuard>
            </ErrorBoundary>
          </ModelProvider>
        </AuthProvider>
      </ErrorBoundary>
    </Router>
  );
};

export default App;
