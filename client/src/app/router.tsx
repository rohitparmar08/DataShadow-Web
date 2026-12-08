import { createBrowserRouter } from 'react-router-dom';
import { ApplyPage } from '../pages/ApplyPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ResultPage } from '../pages/ResultPage';
import { Layout } from './Layout';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <ApplyPage /> },
      { path: '/result', element: <ResultPage /> },
      {
        path: '/server-view',
        lazy: async () => ({ Component: (await import('../pages/ServerViewPage')).ServerViewPage }),
      },
      {
        path: '/report',
        lazy: async () => ({ Component: (await import('../pages/ReportPage')).ReportPage }),
      },
      {
        path: '/playground',
        lazy: async () => ({ Component: (await import('../pages/PlaygroundPage')).PlaygroundPage }),
      },
      {
        path: '/lender/login',
        lazy: async () => ({
          Component: (await import('../pages/LenderLoginPage')).LenderLoginPage,
        }),
      },
      {
        path: '/lender',
        lazy: async () => ({
          Component: (await import('../pages/LenderDashboardPage')).LenderDashboardPage,
        }),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
