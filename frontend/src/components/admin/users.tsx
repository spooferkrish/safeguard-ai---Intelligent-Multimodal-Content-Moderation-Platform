"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { useWorkspace } from "@/components/preview/provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { InputField } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeading } from "@/components/workspace/page-heading";
import { userSchema, type PreviewUser } from "@/lib/preview/schema";

const roleLabels = {
  admin: "Administrator",
  moderator: "Moderator",
  user: "User",
};

function UserEditor({
  user,
  close,
}: {
  user: PreviewUser | null;
  close: () => void;
}) {
  const { workspace, act } = useWorkspace();
  const schema = userSchema
    .omit({ id: true })
    .superRefine((values, context) => {
      if (
        workspace.users.some(
          (existing) =>
            existing.id !== user?.id &&
            existing.email.toLowerCase() === values.email.toLowerCase(),
        )
      )
        context.addIssue({
          code: "custom",
          path: ["email"],
          message: "That email already belongs to a sample user.",
        });
    });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: user ?? { name: "", email: "", role: "user", active: true },
  });
  return (
    <form
      className="stack"
      noValidate
      onSubmit={handleSubmit((values) => {
        act(
          {
            type: "save-user",
            user: { ...values, id: user?.id ?? `user-${crypto.randomUUID()}` },
          },
          user
            ? "Sample user updated for this preview."
            : "Sample user added. No account was created and no invitation email was sent.",
        );
        close();
      })}
    >
      <InputField
        id="user-name"
        label="Full name"
        {...register("name")}
        error={errors.name?.message}
      />
      <InputField
        id="user-email"
        label="Email address"
        type="email"
        {...register("email")}
        error={errors.email?.message}
        placeholder="person@safeguard.example"
      />
      <div className="field">
        <label htmlFor="user-role">Sample role</label>
        <select id="user-role" className="select" {...register("role")}>
          {Object.entries(roleLabels).map(([role, label]) => (
            <option key={role} value={role}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <label className="checkbox-label">
        <input type="checkbox" {...register("active")} />
        Active in the sample workspace
      </label>
      <div className="form-footer">
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {user ? "Save sample user" : "Add sample user"}
        </Button>
      </div>
    </form>
  );
}

export function UserManagement() {
  const { workspace } = useWorkspace();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<PreviewUser["role"] | "">("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PreviewUser | null>(null);
  const rows = workspace.users.filter(
    (user) =>
      (!role || user.role === role) &&
      `${user.name} ${user.email}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  function edit(user: PreviewUser | null) {
    setEditing(user);
    setOpen(true);
  }
  return (
    <>
      <PageHeading
        title="User management"
        description="Explore sample roles and account states. This preview has no access-control enforcement."
      >
        <Button onClick={() => edit(null)}>Add sample user</Button>
      </PageHeading>
      <section className="glass panel">
        <div className="toolbar">
          <div className="field search-field">
            <label htmlFor="user-search">Search users</label>
            <input
              id="user-search"
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or email"
            />
          </div>
          <div className="field">
            <label htmlFor="role-filter">Role</label>
            <select
              id="role-filter"
              className="select"
              value={role}
              onChange={(event) => setRole(event.target.value as typeof role)}
            >
              <option value="">All roles</option>
              {Object.entries(roleLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {rows.length ? (
          <div className="table-wrap">
            <table className="data-table responsive-table">
              <caption className="sr-only">Sample workspace users</caption>
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col">State</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <span className="cell-title">{user.name}</span>
                      <span className="cell-meta">{user.email}</span>
                    </td>
                    <td>{roleLabels[user.role]}</td>
                    <td>
                      <span
                        className={`status-badge ${user.active ? "status-approved" : "status-unknown"}`}
                      >
                        {user.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="align-right">
                      <Button
                        variant="secondary"
                        aria-label={`Edit ${user.name}`}
                        onClick={() => edit(user)}
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No matching sample users"
            description="Try another name or choose all roles."
          >
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setRole("");
              }}
            >
              Clear filters
            </Button>
          </EmptyState>
        )}
        <p className="small muted" style={{ marginTop: 20 }}>
          {rows.length} sample {rows.length === 1 ? "user" : "users"}. Changes
          are temporary; invitations are not sent.
        </p>
      </section>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Edit sample user" : "Add a sample user"}
        description="Use fictional details. Changes stay in the preview and create no real account."
      >
        {open && (
          <UserEditor
            key={editing?.id ?? "new"}
            user={editing}
            close={() => setOpen(false)}
          />
        )}
      </Dialog>
    </>
  );
}
