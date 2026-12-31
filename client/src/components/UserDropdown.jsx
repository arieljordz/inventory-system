import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dropdown } from "react-bootstrap";
import { LuUser, LuMoon, LuSun, LuSettings, LuBookOpen, LuLogOut, LuMonitorDown } from "react-icons/lu";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useConfirm } from "./ConfirmDialog";
import ProfileModal from "./ProfileModal";
import InstallHelpModal from "./InstallHelpModal";
import { UserRoleEnum } from "../enums/enums";
import { useInstallPrompt } from "../hooks/useInstallPrompt";

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

const UserDropdown = () => {
  const { logout, user } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const isAdmin = user?.role === UserRoleEnum.ADMIN;
  const [showProfile, setShowProfile] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const { canInstall, install, helpSteps, closeHelp } = useInstallPrompt();

  const handleLogout = async () => {
    const ok = await confirm({
      title: "Sign out?",
      message: "You will need to sign in with Google again.",
      confirmLabel: "Sign out",
    });
    if (ok) await logout();
  };

  const avatar =
    user?.picture && !imgFailed ? (
      <img src={user.picture} alt="" referrerPolicy="no-referrer" onError={() => setImgFailed(true)} />
    ) : (
      <span className="app-avatar" aria-hidden="true">
        {initials(user?.name)}
      </span>
    );

  return (
    <>
      <Dropdown align="end">
        <Dropdown.Toggle as="button" className="app-user-toggle" aria-label="Account menu">
          {avatar}
          <span className="d-none d-md-block">
            <span className="fw-semibold">{user?.name}</span>
            <small>{user?.role}</small>
          </span>
        </Dropdown.Toggle>

        <Dropdown.Menu className="shadow">
          <Dropdown.Header className="text-truncate" style={{ maxWidth: 260 }}>
            {user?.email}
          </Dropdown.Header>
          <Dropdown.Item onClick={() => setShowProfile(true)}>
            <LuUser className="me-2" aria-hidden="true" /> Profile
          </Dropdown.Item>
          <Dropdown.Item onClick={toggleDarkMode}>
            {darkMode ? <LuSun className="me-2" aria-hidden="true" /> : <LuMoon className="me-2" aria-hidden="true" />}
            {darkMode ? "Light mode" : "Dark mode"}
          </Dropdown.Item>
          {isAdmin && (
            <Dropdown.Item onClick={() => navigate("/settings")}>
              <LuSettings className="me-2" aria-hidden="true" /> Settings
            </Dropdown.Item>
          )}
          <Dropdown.Item href="/documentation" target="_blank" rel="noopener noreferrer">
            <LuBookOpen className="me-2" aria-hidden="true" /> Help &amp; docs
          </Dropdown.Item>
          {canInstall && (
            <Dropdown.Item onClick={install}>
              <LuMonitorDown className="me-2" aria-hidden="true" /> Install app
            </Dropdown.Item>
          )}
          <Dropdown.Divider />
          <Dropdown.Item onClick={handleLogout}>
            <LuLogOut className="me-2" aria-hidden="true" /> Sign out
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown>

      <InstallHelpModal steps={helpSteps} onClose={closeHelp} />
      {showProfile && <ProfileModal user={user} show={showProfile} onClose={() => setShowProfile(false)} />}
    </>
  );
};

export default UserDropdown;
