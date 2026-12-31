import React, { useSyncExternalStore } from "react";
import { Button, Spinner } from "react-bootstrap";
import { getServerNotice, retryNow, subscribeToServerNotice } from "../api/serverWakeup";

const MESSAGES = {
  slow: "The server is waking up. After a quiet time this can take a minute.",
  retrying: "Cannot reach the server. Trying again…",
  offline: "You are offline. The app continues when you are connected.",
  failed: "The server could not be reached.",
};

// Sits above the whole app, because nothing else renders until the session
// check is answered. The status element is always there, so screen readers
// announce the text when it appears.
const ServerNotice = () => {
  const notice = useSyncExternalStore(subscribeToServerNotice, getServerNotice);
  const waiting = notice === "slow" || notice === "retrying";

  return (
    <div className={notice ? `server-notice alert alert-${notice === "failed" ? "danger" : "warning"}` : undefined}>
      {waiting && <Spinner size="sm" className="flex-shrink-0" aria-hidden="true" />}
      <span role="status">{MESSAGES[notice]}</span>
      {notice === "failed" && (
        <Button size="sm" variant="outline-danger" className="flex-shrink-0" onClick={retryNow}>
          Try again
        </Button>
      )}
    </div>
  );
};

export default ServerNotice;
