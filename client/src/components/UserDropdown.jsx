import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import Swal from "sweetalert2";
import ProfileModal from "./ProfileModal";
import { UserRoleEnum } from "../enums/enums";

const UserDropdown = () => {
  const { logout, user } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const isAdmin = user?.role === UserRoleEnum.ADMIN;
  const [open, setOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const dropdownRef = useRef(null);

  const toggleDropdown = (e) => {
    e.preventDefault();
    setOpen((prev) => !prev);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const handleLogout = async (e) => {
    e.preventDefault();

    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You will be logged out from the system.",
      icon: "warning",
      showCancelButton: true,
      cancelButtonColor: "#6c757d",
      confirmButtonText: "Yes, logout",
    });

    if (result.isConfirmed) {
      await logout();
      window.location.href = "/"; // fallback since no navigate
    }
  };

  return (
    <>
      <div className="nav-item dropdown" ref={dropdownRef}>
        {/* Avatar as trigger */}
        <a
          href="#"
          className="nav-link d-flex align-items-center"
          onClick={toggleDropdown}
          role="button"
          title="User Menu"
        >
          <img
            src={
              user?.picture && user.picture.trim() !== ""
                ? user.picture
                : "/default-avatar.png"
            }
            alt="User Avatar"
            className="profile-user-img img-fluid img-circle"
            style={{
              width: "32px",
              height: "32px",
              objectFit: "cover",
              border: "1px solid #ccc",
            }}
          />
        </a>

        {/* Dropdown */}
        {open && (
          <div className="dropdown-menu dropdown-menu-lg dropdown-menu-right show">
            <span className="dropdown-header">Account</span>
            <div className="dropdown-divider"></div>

            {/* Profile */}
            <button
              className="dropdown-item"
              onClick={() => {
                setShowProfile(true); // 👈 open modal
                setOpen(false);
              }}
            >
              <i className="fas fa-user mr-2"></i> Profile
            </button>
            <div className="dropdown-divider"></div>

            {/* Appearance (theme toggle) */}
            <button
              className="dropdown-item d-flex align-items-center"
              onClick={toggleDarkMode}
              title={`Switch to ${darkMode ? "light" : "dark"} mode`}
            >
              <i className={`fas ${darkMode ? "fa-moon" : "fa-sun"} mr-2`}></i>
              Appearance
              <span className="ml-auto badge badge-secondary">
                {darkMode ? "Dark" : "Light"}
              </span>
            </button>
            <div className="dropdown-divider"></div>

            {/* Settings (admin only) */}
            {isAdmin && (
              <>
                <button
                  className="dropdown-item"
                  onClick={() => {
                    setOpen(false);
                    navigate("/settings");
                  }}
                >
                  <i className="fas fa-cog mr-2"></i> Settings
                </button>
                <div className="dropdown-divider"></div>
              </>
            )}

            {/* Logout */}
            <button className="dropdown-item" onClick={handleLogout}>
              <i className="fas fa-sign-out-alt mr-2"></i> Logout
            </button>
          </div>
        )}
      </div>

      {/* Profile Modal */}
      {showProfile && (
        <ProfileModal
          user={user}
          show={showProfile}
          onClose={() => setShowProfile(false)}
        />
      )}
    </>
  );
};

export default UserDropdown;
