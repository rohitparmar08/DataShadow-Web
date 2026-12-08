import { createBrowserRouter } from 'react-router-dom';
import { ApplyPage } from '../pages/ApplyPage';
import { LenderDashboardPage } from '../pages/LenderDashboardPage';
import { LenderLoginPage } from '../pages/LenderLoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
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
        element: (
          <PlaceholderPage
            title="Server View"
            text="What the server stored for each application."
          />
        ),
      },
      {
        path: '/report',
        element: (
          <PlaceholderPage
            title="Privacy Report"
            text="A downloadable summary of what was shared."
          />
        ),
      },
      {
        path: '/playground',
        element: (
          <PlaceholderPage
            title="Classifier Playground"
            text="Try the sensitive-data detectors on any text."
          />
        ),
      },
      { path: '/lender/login', element: <LenderLoginPage /> },
      { path: '/lender', element: <LenderDashboardPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
