/**
 * App Component
 * 
 * Main application component with React Router v6.
 * Uses RouterProvider for better integration with data APIs.
 */

import { RouterProvider } from 'react-router';
import { router } from '@/routes';

export const App = () => {
  return <RouterProvider router={router} />;
};
