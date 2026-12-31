import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { Alert } from "react-bootstrap";
import { useAuth } from "../../context/AuthContext";
import { useSpinner } from "../../context/SpinnerContext";
import InstallButton from "../../components/InstallButton";

const LoginPage = () => {
  const [message, setMessage] = useState("");
  const [variant, setVariant] = useState("danger");
  const navigate = useNavigate();
  const { user, googleLogin } = useAuth();
  const { showSpinner, hideSpinner } = useSpinner();

  const handleGoogleSuccess = async ({ credential }) => {
    if (!credential) {
      setMessage("Google login failed: No credential provided");
      setVariant("danger");
      return;
    }

    setMessage("");
    showSpinner();

    try {
      const response = await googleLogin(credential);

      if (!response.success) {
        setMessage(response.message || "Login failed");
        setVariant(response.message?.includes("not verified") ? "warning" : "danger");
      } else {
        navigate(response.redirectPath);
      }
    } catch (error) {
      console.error("Login error:", error);
      setMessage("Something went wrong during login.");
      setVariant("danger");
    } finally {
      hideSpinner();
    }
  };

  // Already signed in: skip the login screen
  if (user?.isVerified) return <Navigate to="/dashboard" replace />;

  return (
    <div className="login-page">
      <aside className="login-brand d-none d-lg-flex">
        <div className="d-flex align-items-center gap-2">
          <img src="/images/logo.svg" alt="" width="40" height="40" className="login-brand-logo" />
          <span className="fw-semibold fs-5">Inventory</span>
        </div>
        <div>
          <h2 className="display-6 fw-bold mb-3">Stock, orders and sales across all your shops, in one place.</h2>
          <p className="opacity-75 mb-0">
            Track products and items, record walk-ins and freebies, import platform orders and see your profits.
          </p>
        </div>
        <small className="opacity-75">&copy; {new Date().getFullYear()} Kuys Jordz</small>
      </aside>

      <main className="login-main">
        <div className="login-card">
          <img src="/images/logo.svg" alt="" width="56" height="56" className="mb-3 d-lg-none" />
          <h1 className="h3 fw-bold mb-1">Welcome back</h1>
          <p className="text-body-secondary mb-4">Sign in with your Google account to continue.</p>

          <div className="d-flex justify-content-center">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => {
                setMessage("Google login failed");
                setVariant("danger");
              }}
              width="320"
              theme="outline"
              size="large"
              text="signin_with"
              locale="en"
            />
          </div>

          {message && (
            <Alert variant={variant} className="mt-3 mb-0 py-2" role="status">
              {message}
            </Alert>
          )}

          <p className="small text-body-secondary mt-4 mb-0">
            New accounts need an administrator&apos;s approval before they can sign in.
          </p>

          <InstallButton className="d-inline-flex mt-4" />
        </div>
      </main>
    </div>
  );
};

export default LoginPage;
