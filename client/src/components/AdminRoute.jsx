import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { UserRoleEnum } from "../enums/enums";

// Renders its children only for admins; everyone else goes to the dashboard
const AdminRoute = ({ children }) => {
  const { user } = useAuth();

  if (user?.role !== UserRoleEnum.ADMIN) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default AdminRoute;
