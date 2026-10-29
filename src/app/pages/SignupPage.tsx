import { Navigate } from 'react-router-dom';

export const SignupPage = () => {
  // Signup redirects to register page
  return <Navigate to="/register" replace />;
};
