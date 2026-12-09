import React, { useRef, useState } from "react";
import { Modal, Button, Spinner } from "react-bootstrap";
import { LuFileSpreadsheet, LuUpload } from "react-icons/lu";
import { PlatformEnum } from "../../enums/enums";

const ACCEPT = ".xlsx,.xls,.csv";

/**
 * Pick a platform and a spreadsheet, then import.
 * onImport(file, platformKey) returns a promise; the dialog closes when it
 * resolves and stays open (keeping the choices) when it rejects.
 */
const ImportDialog = ({ show, onClose, title, description, onImport }) => {
  const inputRef = useRef(null);
  const [platform, setPlatform] = useState("SHOPEE");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setFile(null);
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      await onImport(file, platform);
      setFile(null);
      onClose();
    } catch {
      // caller already showed the error
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal show={show} onHide={close} backdrop="static" centered fullscreen="sm-down" aria-labelledby="import-title">
      <form onSubmit={submit} className="d-flex flex-column h-100">
        <Modal.Header closeButton={!busy}>
          <Modal.Title as="h2" className="fs-5" id="import-title">
            {title}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {description && <p className="text-body-secondary">{description}</p>}

          <fieldset className="mb-3">
            <legend className="form-label fs-6 mb-2">Platform</legend>
            <div className="btn-group w-100" role="group">
              {Object.entries(PlatformEnum).map(([key, label]) => (
                <React.Fragment key={key}>
                  <input
                    type="radio"
                    className="btn-check"
                    name="import-platform"
                    id={`import-platform-${key}`}
                    checked={platform === key}
                    onChange={() => setPlatform(key)}
                    disabled={busy}
                  />
                  <label className="btn btn-outline-primary" htmlFor={`import-platform-${key}`}>
                    {label}
                  </label>
                </React.Fragment>
              ))}
            </div>
          </fieldset>

          <div className="form-label">File</div>
          <button type="button" className="import-drop" onClick={() => inputRef.current?.click()} disabled={busy}>
            {file ? <LuFileSpreadsheet aria-hidden="true" /> : <LuUpload aria-hidden="true" />}
            <span className="fw-semibold text-break">{file ? file.name : "Choose a spreadsheet"}</span>
            <span className="small text-body-secondary">{file ? "Click to pick a different file" : "Excel (.xlsx, .xls) or CSV"}</span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="d-none"
            aria-label="Spreadsheet file"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              e.target.value = "";
            }}
          />
        </Modal.Body>
        <Modal.Footer className="mt-auto">
          <Button variant="outline-secondary" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={!file || busy}>
            {busy && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            {busy ? "Importing…" : "Import"}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

export default ImportDialog;
