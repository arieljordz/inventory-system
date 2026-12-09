import React, { useState } from "react";
import { Modal, Button } from "react-bootstrap";
import { formatDateString } from "../utils/commonUtils";
import VerifiedBadge from "./VerifiedBadge";

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

const ProfileModal = ({ user, show, onClose }) => {
  const [broken, setBroken] = useState(false);
  if (!user) return null;

  return (
    <Modal show={show} onHide={onClose} centered aria-labelledby="profile-title">
      <Modal.Header closeButton>
        <Modal.Title as="h2" className="fs-5" id="profile-title">
          Your profile
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <div className="d-flex align-items-center gap-3 mb-4">
          {user.picture && !broken ? (
            <img src={user.picture} alt="" className="user-avatar user-avatar-lg" onError={() => setBroken(true)} />
          ) : (
            <span className="user-avatar user-avatar-lg" aria-hidden="true">
              {initials(user.name)}
            </span>
          )}
          <div className="min-w-0">
            <div className="fs-5 fw-semibold text-truncate">{user.name}</div>
            <div className="text-body-secondary text-truncate">{user.email}</div>
            <div className="d-flex gap-2 mt-1">
              <VerifiedBadge status={user.isVerified} />
              {user.role && (
                <span className="badge rounded-pill status-badge bg-primary-subtle text-primary-emphasis text-capitalize">{user.role}</span>
              )}
            </div>
          </div>
        </div>

        <dl className="detail-grid">
          <div>
            <dt>Joined</dt>
            <dd>{formatDateString(user.createdAt)}</dd>
          </div>
          <div>
            <dt>Last updated</dt>
            <dd>{formatDateString(user.updatedAt)}</dd>
          </div>
        </dl>
      </Modal.Body>

      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ProfileModal;
