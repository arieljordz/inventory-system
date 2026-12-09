import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Renders its children only for signed-in, admin-verified users; everyone
// else goes back to the login page.
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="text-center mt-5">Checking session...</div>;
  }

  if (!user || !user.isVerified) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;
