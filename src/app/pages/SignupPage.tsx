import { Navigate } from 'react-router-dom';
import { authPath } from '@/shared/navigation';

export const SignupPage = () => {
  // Signup redirects to register page
  return <Navigate to={authPath.register()} replace />;
};
