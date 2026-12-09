import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { Form, InputGroup, Spinner } from "react-bootstrap";
import { getCommission, updateCommission } from "../../services/settingsService";

const SettingsCommissions = () => {
  const [commission, setCommission] = useState(""); // percentage string, e.g. "25"
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getCommission()
      .then((data) => {
        if (data?.value !== undefined) {
          const pct = String(+(data.value * 100).toFixed(4)); // 0.25 -> "25"
          setCommission(pct);
          setSaved(pct);
        }
      })
      .catch((error) => {
        console.error(error);
        toast.error("Failed to load commission settings.");
      })
      .finally(() => setLoading(false));
  }, []);

  const numeric = parseFloat(commission);
  const invalid = commission.trim() !== "" && (isNaN(numeric) || numeric < 0 || numeric > 100);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!commission.trim() || invalid) {
      toast.error("Commission must be between 0 and 100.");
      return;
    }
    try {
      setSaving(true);
      await updateCommission(numeric / 100);
      setSaved(commission);
      toast.success("Commission updated.");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update commission.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Form className="card card-body settings-narrow" onSubmit={handleUpdate}>
      <h2 className="fs-6 fw-semibold mb-1">Platform commission</h2>
      <p className="small text-body-secondary mb-3">The share the platforms keep from each sale. It is used when calculating profits.</p>

      <Form.Group controlId="commission">
        <Form.Label>Commission</Form.Label>
        {loading ? (
          <div className="placeholder-glow">
            <span className="placeholder col-12 rounded" style={{ height: 38 }} />
          </div>
        ) : (
          <InputGroup hasValidation>
            <Form.Control
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="any"
              value={commission}
              onChange={(e) => setCommission(e.target.value)}
              isInvalid={invalid}
              required
            />
            <InputGroup.Text>%</InputGroup.Text>
            <Form.Control.Feedback type="invalid">Enter a number from 0 to 100.</Form.Control.Feedback>
          </InputGroup>
        )}
      </Form.Group>

      <div className="d-flex justify-content-end mt-3">
        <button type="submit" className="btn btn-primary" disabled={loading || saving || invalid || commission === saved}>
          {saving && <Spinner size="sm" className="me-2" aria-hidden="true" />}
          Save changes
        </button>
      </div>
    </Form>
  );
};

export default SettingsCommissions;
