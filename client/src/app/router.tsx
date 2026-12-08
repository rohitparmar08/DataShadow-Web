import { createBrowserRouter } from 'react-router-dom';
import { ApplyPage } from '../pages/ApplyPage';
import { LenderDashboardPage } from '../pages/LenderDashboardPage';
import { LenderLoginPage } from '../pages/LenderLoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { PlaygroundPage } from '../pages/PlaygroundPage';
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
      {
        path: '/report',
        element: (
          <PlaceholderPage
            title="Privacy Report"
            text="A downloadable summary of what was shared."
          />
        ),
      },
      { path: '/playground', element: <PlaygroundPage /> },
      { path: '/lender/login', element: <LenderLoginPage /> },
      { path: '/lender', element: <LenderDashboardPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
