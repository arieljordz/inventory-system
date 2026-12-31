import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/main.scss";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext";
import { SpinnerProvider } from "./context/SpinnerContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import "./hooks/useInstallPrompt"; // catch the install offer before anything renders
import { ConfirmProvider } from "./components/ConfirmDialog.jsx";
import ServerNotice from "./components/ServerNotice.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ServerNotice />
    <AuthProvider>
      <ThemeProvider>
        <SpinnerProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </SpinnerProvider>
      </ThemeProvider>
    </AuthProvider>
  </StrictMode>
);
