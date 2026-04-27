import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';

const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const CreatePage = lazy(() => import('./pages/CreatePage'));
const TemplatesPage = lazy(() => import('./pages/TemplatesPage'));
const MyWorksPage = lazy(() => import('./pages/MyWorksPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

const Loading = () => (
  <div className="flex items-center justify-center min-h-screen bg-background">
    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
  </div>
);

const wrap = (el: ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
  /** 无需登录即可访问 */
  public?: boolean;
}

export const routes: RouteConfig[] = [
  {
    name: '首页',
    path: '/',
    element: wrap(<HomePage />),
    public: true,
    visible: true,
  },
  {
    name: '登录',
    path: '/login',
    element: wrap(<LoginPage />),
    public: true,
    visible: false,
  },
  {
    name: '创建',
    path: '/create',
    element: wrap(<CreatePage />),
    public: false,
    visible: true,
  },
  {
    name: '编辑',
    path: '/create/:id',
    element: wrap(<CreatePage />),
    public: false,
    visible: false,
  },
  {
    name: '模板库',
    path: '/templates',
    element: wrap(<TemplatesPage />),
    public: true,
    visible: true,
  },
  {
    name: '我的作品',
    path: '/my-works',
    element: wrap(<MyWorksPage />),
    public: false,
    visible: true,
  },
  {
    name: '设置',
    path: '/settings',
    element: wrap(<SettingsPage />),
    public: false,
    visible: true,
  },
];
