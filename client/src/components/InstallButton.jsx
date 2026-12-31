import React from "react";
import { Button } from "react-bootstrap";
import { LuMonitorDown } from "react-icons/lu";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import InstallHelpModal from "./InstallHelpModal";

// No button when the app is already installed or can't be installed here
const InstallButton = ({ className = "", labelClassName = "" }) => {
  const { canInstall, install, helpSteps, closeHelp } = useInstallPrompt();

  return (
    <>
      {canInstall && (
        <Button
          variant="outline-primary"
          className={`align-items-center justify-content-center gap-2 text-nowrap ${className}`}
          aria-label="Install app"
          title="Install app"
          onClick={install}
        >
          <LuMonitorDown aria-hidden="true" />
          <span className={labelClassName}>Install app</span>
        </Button>
      )}
      <InstallHelpModal steps={helpSteps} onClose={closeHelp} />
    </>
  );
};

export default InstallButton;
