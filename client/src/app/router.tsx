import { createBrowserRouter } from 'react-router-dom';
import { ApplyPage } from '../pages/ApplyPage';
import { LenderDashboardPage } from '../pages/LenderDashboardPage';
import { LenderLoginPage } from '../pages/LenderLoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PlaygroundPage } from '../pages/PlaygroundPage';
import { ReportPage } from '../pages/ReportPage';
import { ResultPage } from '../pages/ResultPage';
import { ServerViewPage } from '../pages/ServerViewPage';
import { Layout } from './Layout';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <ApplyPage /> },
      { path: '/result', element: <ResultPage /> },
      { path: '/server-view', element: <ServerViewPage /> },
      { path: '/report', element: <ReportPage /> },
      { path: '/playground', element: <PlaygroundPage /> },
      { path: '/lender/login', element: <LenderLoginPage /> },
      { path: '/lender', element: <LenderDashboardPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
