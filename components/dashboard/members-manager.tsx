"use client";

import { useState } from "react";
import { Loader2, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OrganizationMember } from "@/lib/analytics/organizations";
import type { Role } from "@/lib/access";

const ROLE_OPTIONS: Role[] = ["VIEWER", "ADMIN", "OWNER"];

function roleVariant(role: string): "secondary" | "success" | "warning" | "outline" {
  if (role === "OWNER") return "warning";
  if (role === "ADMIN") return "success";
  return "secondary";
}

export function MembersManager({
  installationId,
  initialMembers,
  initialRole,
  currentUserId,
}: {
  installationId: string;
  initialMembers: OrganizationMember[];
  initialRole: Role;
  currentUserId: string;
}) {
  const [members, setMembers] = useState(initialMembers);
  const [role] = useState(initialRole);
  const [login, setLogin] = useState("");
  const [newRole, setNewRole] = useState<Role>(initialRole === "OWNER" ? "ADMIN" : "VIEWER");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canManage = role === "OWNER" || role === "ADMIN";

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!login.trim()) return;
    setBusy("add");
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/installations/${installationId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ githubLogin: login.trim(), role: newRole }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        member?: OrganizationMember;
        error?: string;
      };
      if (!response.ok || !data.member) {
        setError(data.error ?? "Could not add member");
        return;
      }
      setMembers((current) => [...current, data.member!]);
      setLogin("");
      setNotice(`Added @${data.member.githubLogin ?? login} as ${data.member.role}.`);
    } catch {
      setError("Network error while adding member");
    } finally {
      setBusy(null);
    }
  };

  const handleRoleChange = async (memberId: string, nextRole: Role) => {
    setBusy(memberId);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/installations/${installationId}/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        member?: OrganizationMember;
        error?: string;
      };
      if (!response.ok || !data.member) {
        setError(data.error ?? "Could not update role");
        return;
      }
      setMembers((current) =>
        current.map((member) => (member.id === memberId ? data.member! : member)),
      );
      setNotice(`@${data.member.githubLogin ?? "member"} is now ${data.member.role}.`);
    } catch {
      setError("Network error while updating role");
    } finally {
      setBusy(null);
    }
  };

  const handleRemove = async (memberId: string) => {
    setBusy(memberId);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/installations/${installationId}/members/${memberId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not remove member");
        return;
      }
      setMembers((current) => current.filter((member) => member.id !== memberId));
      setNotice("Member removed.");
    } catch {
      setError("Network error while removing member");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-3">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
        <ShieldCheck className="size-3.5 text-[#9ec2ff]" />
        Members &amp; access
        <span className="font-normal text-slate-500">
          (your role: <span className="font-mono">{role}</span>)
        </span>
      </div>
      <ul className="mt-2.5 divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-black/20">
        {members.map((member) => {
          const isSelf = member.userId === currentUserId;
          const canEdit = canManage && !isSelf && (role === "OWNER" || member.role === "VIEWER");
          return (
            <li
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {member.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={member.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="size-6 rounded-full border border-white/10"
                  />
                ) : (
                  <span className="grid size-6 place-items-center rounded-full bg-white/[0.08] text-[10px] font-semibold text-slate-300">
                    {(member.githubLogin ?? member.name ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-slate-200">
                    {member.name ?? member.githubLogin ?? "Unknown user"}
                    {isSelf ? <span className="ml-1.5 text-slate-500">(you)</span> : null}
                  </div>
                  <div className="truncate font-mono text-[10.5px] text-slate-500">
                    @{member.githubLogin ?? "unknown"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canEdit ? (
                  <>
                    <select
                      aria-label={`Role for ${member.githubLogin ?? "member"}`}
                      value={member.role}
                      disabled={
                        busy === member.id || (role !== "OWNER" && member.role !== "VIEWER")
                      }
                      onChange={(event) => handleRoleChange(member.id, event.target.value as Role)}
                      className="h-7 rounded-md border border-white/10 bg-[#0b1220] px-2 text-[11px] text-slate-200"
                    >
                      {(role === "OWNER"
                        ? ROLE_OPTIONS
                        : ROLE_OPTIONS.filter((r) => r !== "OWNER")
                      ).map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label={`Remove ${member.githubLogin ?? "member"}`}
                      title="Remove member"
                      disabled={busy === member.id}
                      onClick={() => handleRemove(member.id)}
                      className="grid size-7 place-items-center rounded-md text-slate-400 transition-colors hover:bg-red-400/10 hover:text-red-300 disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </>
                ) : (
                  <Badge variant={roleVariant(member.role)}>{member.role}</Badge>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {canManage && (
        <form onSubmit={handleAdd} className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[160px] flex-1">
            <Label
              htmlFor={`member-login-${installationId}`}
              className="text-[11px] text-slate-400"
            >
              GitHub login
            </Label>
            <Input
              id={`member-login-${installationId}`}
              value={login}
              onChange={(event) => setLogin(event.target.value)}
              placeholder="octocat"
              className="mt-1 h-8 text-xs"
              autoComplete="off"
            />
          </div>
          <div>
            <Label htmlFor={`member-role-${installationId}`} className="text-[11px] text-slate-400">
              Role
            </Label>
            <select
              id={`member-role-${installationId}`}
              value={newRole}
              onChange={(event) => setNewRole(event.target.value as Role)}
              className="mt-1 block h-8 rounded-md border border-white/10 bg-[#0b1220] px-2 text-xs text-slate-200"
            >
              {(role === "OWNER" ? ROLE_OPTIONS : ROLE_OPTIONS.filter((r) => r !== "OWNER")).map(
                (option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ),
              )}
            </select>
          </div>
          <Button type="submit" size="sm" disabled={busy === "add" || !login.trim()}>
            {busy === "add" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <UserPlus className="size-3.5" />
            )}
            Add member
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-2 text-[11px] text-red-300">
          {error}
        </p>
      )}
      {notice && <p className="mt-2 text-[11px] text-emerald-300">{notice}</p>}
      {!canManage && (
        <p className="mt-2 text-[10.5px] text-slate-500">
          Viewers have read-only access to this organization dashboard.
        </p>
      )}
    </div>
  );
}
