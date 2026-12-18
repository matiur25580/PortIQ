import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { apiRequest, type OrganizationSummary } from './lib/api';

type MemberRole = 'owner' | 'admin' | 'operations_manager' | 'dispatcher' | 'viewer';
type Member = {
  membershipId: string;
  userId: string;
  email: string;
  displayName: string;
  role: MemberRole;
  status: 'active' | 'invited';
};
const roleLabel = (role: MemberRole) => role.replaceAll('_', ' ');

export function OrganizationMembersWorkspace({ organization, token, onBack }: {
  organization: OrganizationSummary; token: string; onBack: () => void;
}) {
  const base = '/organizations/' + organization.id;
  const canManage = organization.role === 'owner' || organization.role === 'admin';
  const canAssignAdmin = organization.role === 'owner';
  const roleOptions: MemberRole[] = canAssignAdmin
    ? ['admin', 'operations_manager', 'dispatcher', 'viewer']
    : ['operations_manager', 'dispatcher', 'viewer'];
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedRoles, setSelectedRoles] = useState<Record<string, MemberRole>>({});
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<MemberRole>(canAssignAdmin ? 'admin' : 'operations_manager');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await apiRequest<{ members: Member[] }>(base + '/members', {}, token);
    setMembers(data.members);
    setSelectedRoles(Object.fromEntries(data.members.map((member) => [member.membershipId, member.role])));
  }, [base, token]);

  useEffect(() => {
    void load().catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not load organization members'));
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    setMessage('');
    try {
      await action();
      await load();
      setMessage(success);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The organization access change failed');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(() => apiRequest(base + '/invitations', {
      method: 'POST', body: JSON.stringify({ email, role: inviteRole }),
    }, token), 'Invitation created. The member can accept it from their PortIQ workspace.')
      .then((success) => { if (success) setEmail(''); });
  }

  function updateRole(member: Member) {
    const role = selectedRoles[member.membershipId];
    if (!role || role === member.role) return;
    void run(() => apiRequest(base + '/members/' + member.membershipId, {
      method: 'PATCH', body: JSON.stringify({ role }),
    }, token), 'Member role updated.');
  }

  function suspend(member: Member) {
    const action = member.status === 'invited' ? 'Invitation cancelled.' : 'Membership suspended.';
    if (!window.confirm(member.status === 'invited'
      ? 'Cancel the pending invitation for ' + member.email + '?'
      : 'Suspend ' + member.email + '\'s organization access?')) return;
    void run(() => apiRequest(base + '/members/' + member.membershipId, { method: 'DELETE' }, token), action);
  }

  return <main className="workspace-shell operations-shell">
    <nav className="topbar">
      <a className="brand" href="/"><span className="brand-mark">P</span><span>PORT<span className="brand-accent">IQ</span></span></a>
      <div className="user-menu"><button className="secondary-button" onClick={onBack}>Back to operations</button><span>{organization.name}</span></div>
    </nav>
    <section className="workspace-hero">
      <p className="eyebrow">MILESTONE 24 · ORGANIZATION ADMINISTRATION</p>
      <h1>People, roles &<br /><em>workspace access.</em></h1>
      <p className="auth-copy">Manage active memberships and pending invitations with organization-scoped permissions. Owner-only controls protect administrator assignment and the final active owner.</p>
    </section>
    {message && <p className="form-message" role="status">{message}</p>}
    <section className="operations-grid">
      <div className="workspace-panel">
        <p className="eyebrow">MEMBER DIRECTORY</p><h2>Organization members</h2>
        <p className="field-hint">{members.filter((member) => member.status === 'active').length} active · {members.filter((member) => member.status === 'invited').length} invited</p>
        {members.length === 0 ? <p className="empty-state">No members found.</p> : members.map((member) => (
          <article className="organization-row member-row" key={member.membershipId}>
            <div className="member-identity">
              <strong>{member.displayName}</strong><span>{member.email}</span>
              <span className="role-pill">{roleLabel(member.role)} · {member.status}</span>
            </div>
            {canManage && member.role !== 'owner' && <div className="member-actions">
              <label className="sr-only" htmlFor={'member-role-' + member.membershipId}>Role for {member.email}</label>
              <select id={'member-role-' + member.membershipId} aria-label={'Role for ' + member.email} value={selectedRoles[member.membershipId] ?? member.role}
                onChange={(event) => setSelectedRoles((current) => ({ ...current, [member.membershipId]: event.target.value as MemberRole }))}>
                {roleOptions.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}
              </select>
              <button className="secondary-button" disabled={busy || selectedRoles[member.membershipId] === member.role} onClick={() => updateRole(member)}>Save role</button>
              <button className="text-button danger-button" disabled={busy} onClick={() => suspend(member)}>{member.status === 'invited' ? 'Cancel invite' : 'Suspend'}</button>
            </div>}
          </article>
        ))}
      </div>
      {canManage ? <div className="workspace-panel">
        <p className="eyebrow">CONTROLLED INVITATION</p><h2>Invite an existing account</h2>
        <p className="field-hint">Invitations are sent to existing active PortIQ accounts. New users must register before they can be invited.</p>
        <form onSubmit={invite}>
          <label>Email address<input type="email" autoComplete="off" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Assigned role<select value={inviteRole} onChange={(event) => setInviteRole(event.target.value as MemberRole)}>{roleOptions.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}</select></label>
          <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Create invitation'}</button>
        </form>
        {!canAssignAdmin && <p className="field-hint">Only the organization owner can assign the Admin role.</p>}
      </div> : <div className="workspace-panel">
        <p className="eyebrow">READ-ONLY ACCESS</p><h2>Membership oversight</h2>
        <p className="auth-copy">Your Operations Manager role can view the member directory. Role changes, invitations and suspensions are restricted to organization owners and admins.</p>
      </div>}
    </section>
    <footer><span>PORT<span className="brand-accent">IQ</span></span><span>Changes are enforced by organization membership and server-side role checks.</span><span>© 2026 PORTIQ</span></footer>
  </main>;
}
