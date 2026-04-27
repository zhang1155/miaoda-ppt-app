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
            <ErrorBoundary>
              <RouteGuard>
                <IntersectObserver />
                <div className="flex flex-col min-h-screen dark">
                  <main className="flex-grow">
                    <Routes>
                      {routes.map((route, index) => (
                        <Route key={index} path={route.path} element={
                          <ErrorBoundary key={route.path}>
                            {route.element}
                          </ErrorBoundary>
                        } />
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
