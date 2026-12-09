import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { LuFlag } from "react-icons/lu";
import { getFeatureFlags, updateFeatureFlag } from "../../services/settingsService";

const SettingsFlags = () => {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(null); // key being saved

  useEffect(() => {
    getFeatureFlags()
      .then((res) => setFlags(res.data || []))
      .catch((error) => {
        console.error("Failed to load feature flags", error);
        toast.error("Failed to load feature flags");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = async (key, currentValue) => {
    const newValue = !currentValue;
    try {
      setPending(key);
      await updateFeatureFlag(key, newValue);
      setFlags((prev) => prev.map((f) => (f.key === key ? { ...f, enabled: newValue } : f)));
      toast.success(`${newValue ? "Turned on" : "Turned off"} ${key}`);
    } catch (error) {
      console.error("Failed to update feature flag", error);
      toast.error("Failed to update feature flag");
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="card" aria-labelledby="flags-title">
      <div className="card-body pb-2">
        <h2 id="flags-title" className="fs-6 fw-semibold mb-1">
          Feature flags
        </h2>
        <p className="small text-body-secondary mb-0">Turn features on or off for everyone. Changes apply right away.</p>
      </div>

      {loading ? (
        <div className="placeholder-glow p-3">
          {[0, 1, 2].map((i) => (
            <span key={i} className="placeholder col-12 rounded mb-2" style={{ height: 44 }} />
          ))}
        </div>
      ) : flags.length === 0 ? (
        <div className="dt-empty">
          <LuFlag aria-hidden="true" />
          <strong>No feature flags</strong>
        </div>
      ) : (
        <ul className="list-group list-group-flush">
          {flags.map(({ key, name, description, enabled }) => (
            <li key={key} className="list-group-item d-flex align-items-center gap-3 py-3">
              <div className="min-w-0 me-auto">
                <label htmlFor={`flag-${key}`} className="fw-semibold d-block mb-0">
                  {name || key}
                </label>
                <span className="small text-body-secondary">{description || "No description"}</span>
              </div>
              <div className="form-check form-switch m-0 fs-5">
                <input
                  id={`flag-${key}`}
                  className="form-check-input m-0"
                  type="checkbox"
                  role="switch"
                  checked={!!enabled}
                  disabled={pending === key}
                  onChange={() => handleToggle(key, enabled)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default SettingsFlags;
