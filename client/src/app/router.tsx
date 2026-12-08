import { createBrowserRouter } from 'react-router-dom';
import { ApplyPage } from '../pages/ApplyPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { Layout } from './Layout';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <ApplyPage /> },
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
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
