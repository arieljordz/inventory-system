import React from "react";
import { useSearchParams } from "react-router-dom";
import { LuDatabase, LuEraser, LuFlag, LuLifeBuoy, LuPercent } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import SettingsBackups from "./SettingsBackups";
import SettingsCleanup from "./SettingsCleanup";
import SettingsSupports from "./SettingsSupports";
import SettingsFlags from "./SettingsFlags";
import SettingsCommissions from "./SettingsCommissions";

const TABS = [
  { key: "backup", label: "Backups", icon: LuDatabase, Component: SettingsBackups },
  { key: "cleanup", label: "Data cleanup", icon: LuEraser, Component: SettingsCleanup },
  { key: "feature-flag", label: "Feature flags", icon: LuFlag, Component: SettingsFlags },
  { key: "support", label: "Order support", icon: LuLifeBuoy, Component: SettingsSupports },
  { key: "commission", label: "Commission", icon: LuPercent, Component: SettingsCommissions },
];

const SettingsPage = () => {
  const [params, setParams] = useSearchParams();
  const active = TABS.find((t) => t.key === params.get("tab")) || TABS[0];
  const Active = active.Component;

  return (
    <>
      <PageHeader title="Settings" section="Admin" />

      <nav className="settings-tabs mb-4" aria-label="Settings sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`settings-tab ${t.key === active.key ? "active" : ""}`}
            aria-current={t.key === active.key ? "page" : undefined}
            onClick={() => setParams(t.key === TABS[0].key ? {} : { tab: t.key }, { replace: true })}
          >
            <t.icon aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </nav>

      <Active />
    </>
  );
};

export default SettingsPage;
