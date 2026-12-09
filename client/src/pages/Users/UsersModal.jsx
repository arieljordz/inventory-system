import React from "react";
import { Modal, Button, Form, Row, Col, Spinner } from "react-bootstrap";
import { UserRoleEnum } from "../../enums/enums";

const ROLES = Object.values(UserRoleEnum);

const UsersModal = ({ show, onClose, form, setForm, onSubmit, isEditMode, saving }) => {
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  return (
    <Modal show={show} onHide={onClose} backdrop="static" fullscreen="sm-down" centered aria-labelledby="user-title">
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <Modal.Header closeButton={!saving}>
          <Modal.Title as="h2" className="fs-5" id="user-title">
            {isEditMode ? "Edit user" : "Add user"}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Row className="g-3">
            <Form.Group as={Col} xs={12} controlId="user-name">
              <Form.Label>Full name</Form.Label>
              <Form.Control name="name" value={form.name || ""} onChange={handleChange} autoComplete="off" required autoFocus />
            </Form.Group>
            <Form.Group as={Col} xs={12} controlId="user-email">
              <Form.Label>Email</Form.Label>
              <Form.Control
                name="email"
                type="email"
                value={form.email || ""}
                onChange={handleChange}
                autoComplete="off"
                required
                disabled={isEditMode}
              />
              {isEditMode && <Form.Text>Email can't be changed.</Form.Text>}
            </Form.Group>
            {!isEditMode && (
              <Form.Group as={Col} xs={12} controlId="user-password">
                <Form.Label>Password</Form.Label>
                <Form.Control name="password" type="password" value={form.password || ""} onChange={handleChange} autoComplete="new-password" required />
              </Form.Group>
            )}
            <Form.Group as={Col} xs={12} controlId="user-picture">
              <Form.Label>
                Profile picture URL <span className="text-body-secondary fw-normal">(optional)</span>
              </Form.Label>
              <Form.Control name="picture" type="url" value={form.picture || ""} onChange={handleChange} disabled={isEditMode} />
            </Form.Group>
            <Form.Group as={Col} sm={6} controlId="user-role">
              <Form.Label>Role</Form.Label>
              <Form.Select name="role" value={form.role || ""} onChange={handleChange} required>
                <option value="" disabled>
                  Choose a role
                </option>
                {ROLES.map((r) => (
                  <option key={r} value={r} className="text-capitalize">
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Col sm={6} className="d-flex align-items-end">
              <Form.Check
                type="switch"
                id="user-verified"
                name="isVerified"
                checked={!!form.isVerified}
                onChange={handleChange}
                label="Verified"
                className="mb-2"
              />
            </Col>
          </Row>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            {isEditMode ? "Save changes" : "Add user"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default UsersModal;
