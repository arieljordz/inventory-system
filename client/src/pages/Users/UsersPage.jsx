import React, { useState } from "react";
import { LuUserPlus, LuPencil, LuTrash2 } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import DataTable, { TableToolbar, TablePagination, useTableDensity } from "../../components/ui/DataTable";
import RowMenu from "../../components/ui/RowMenu";
import VerifiedBadge from "../../components/VerifiedBadge";
import { useUsers } from "../../hooks/useUsers";
import { useConfirmDelete } from "../../hooks/useConfirmDelete";
import UsersModal from "./UsersModal";

const EMPTY_USER = { name: "", email: "", picture: "", password: "", isVerified: true, role: "" };

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

const Avatar = ({ user }) => {
  const [broken, setBroken] = useState(false);
  return user.picture && !broken ? (
    <img src={user.picture} alt="" className="user-avatar" onError={() => setBroken(true)} />
  ) : (
    <span className="user-avatar" aria-hidden="true">
      {initials(user.name)}
    </span>
  );
};

const COLUMNS = [
  {
    key: "name",
    header: "User",
    card: "title",
    render: (u) => (
      <div className="d-flex align-items-center gap-2 min-w-0">
        <Avatar user={u} />
        <div className="min-w-0">
          <div className="fw-semibold text-truncate">{u.name || "—"}</div>
          <div className="small text-body-secondary text-truncate">{u.email}</div>
        </div>
      </div>
    ),
  },
  {
    key: "role",
    header: "Role",
    card: "badge",
    render: (u) => (
      <span
        className={`badge rounded-pill status-badge text-capitalize ${
          u.role === "admin" ? "bg-primary-subtle text-primary-emphasis" : "bg-secondary-subtle text-secondary-emphasis"
        }`}
      >
        {u.role || "—"}
      </span>
    ),
  },
  { key: "isVerified", header: "Status", card: "field", render: (u) => <VerifiedBadge status={u.isVerified} /> },
];

const UsersPage = () => {
  const u = useUsers(10);
  const confirmDelete = useConfirmDelete();
  const [density, setDensity] = useTableDensity();
  const [editing, setEditing] = useState(null); // null | { form, isEdit }

  const openCreate = () => setEditing({ form: { ...EMPTY_USER }, isEdit: false });
  // Edit sends the user as loaded (no empty password field)
  const openEdit = (user) => setEditing({ form: { ...user }, isEdit: true });

  const handleSubmit = async () => {
    if (await u.saveUser(editing.form, editing.isEdit)) setEditing(null);
  };

  return (
    <>
      <PageHeader
        title="Users"
        section="Admin"
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <LuUserPlus className="me-1" aria-hidden="true" /> Add user
          </button>
        }
      />

      <div className="card dt-card-wrap">
        <TableToolbar search={u.search} onSearch={u.setSearch} placeholder="Search by name or email" density={density} onDensity={setDensity} />
        <DataTable
          caption="Users"
          columns={COLUMNS}
          rows={u.users}
          loading={u.loading}
          density={density}
          emptyTitle="No users found"
          emptyHint={u.search ? "Try a different search." : "Add a user to give them access."}
          actions={(user) => (
            <>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => openEdit(user)}
                aria-label={`Edit ${user.name || user.email}`}
              >
                <LuPencil aria-hidden="true" />
                <span className="d-none d-lg-inline ms-1">Edit</span>
              </button>
              <RowMenu
                label={`More actions for ${user.name || user.email}`}
                items={[{ label: "Delete", icon: LuTrash2, onClick: () => u.removeUser(user, confirmDelete), danger: true }]}
              />
            </>
          )}
        />
        <TablePagination page={u.page} pageSize={u.limit} total={u.total} onPage={u.setPage} onPageSize={u.setLimit} disabled={u.loading} />
      </div>

      <UsersModal
        show={!!editing}
        onClose={() => !u.saving && setEditing(null)}
        form={editing?.form || EMPTY_USER}
        setForm={(fn) => setEditing((e) => ({ ...e, form: typeof fn === "function" ? fn(e.form) : fn }))}
        onSubmit={handleSubmit}
        isEditMode={!!editing?.isEdit}
        saving={u.saving}
      />
    </>
  );
};

export default UsersPage;
