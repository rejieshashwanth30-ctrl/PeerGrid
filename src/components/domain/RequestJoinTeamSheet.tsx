import React, { useEffect, useState } from 'react';
import type { Team } from '../../types/domain';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Textarea } from '../ui/Textarea';

interface RequestJoinTeamSheetProps {
  open: boolean;
  onClose: () => void;
  team: Team;
  onSubmit: (roleId: string, message?: string) => Promise<boolean>;
}

export function RequestJoinTeamSheet({
  open,
  onClose,
  team,
  onSubmit,
}: RequestJoinTeamSheetProps) {
  const openRoles = team.roles.filter((r) => r.openCount > 0);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(openRoles[0]?.id ?? '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const firstOpen = team.roles.find((r) => r.openCount > 0);
    setSelectedRoleId(firstOpen?.id ?? '');
    setMessage('');
    setError('');
  }, [open, team]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!selectedRoleId) {
      setError('Please select an open role to request.');
      return;
    }
    setError('');
    setSubmitting(true);
    const ok = await onSubmit(selectedRoleId, message.trim() || undefined);
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Request to Join"
      description={team.name}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <span className="block text-[13.5px] font-medium text-[var(--text-primary)]">
            Which role do you want to join as?
          </span>

          <div className="space-y-2" role="radiogroup" aria-label="Select team role">
            {team.roles.map((role) => {
              const isFull = role.openCount === 0;
              const isSelected = selectedRoleId === role.id;

              return (
                <label
                  key={role.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                    isFull
                      ? 'border-[var(--border)] bg-[var(--surface-subtle)] opacity-60 cursor-not-allowed'
                      : isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-subtle)] cursor-pointer'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="radio"
                      name="team-role"
                      value={role.id}
                      checked={isSelected}
                      disabled={isFull || submitting}
                      onChange={() => {
                        setSelectedRoleId(role.id);
                        if (error) setError('');
                      }}
                      className="h-4 w-4 accent-[var(--accent)] shrink-0"
                    />
                    <span className="text-[14px] font-medium text-[var(--text-primary)] truncate">
                      {role.name}
                    </span>
                  </div>

                  <span
                    className={`text-[12px] font-medium shrink-0 tabular-nums ${
                      isFull ? 'text-[var(--text-muted)]' : 'text-[var(--success)]'
                    }`}
                  >
                    {isFull
                      ? 'Full'
                      : `${role.openCount} ${role.openCount === 1 ? 'spot' : 'spots'} available`}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <Textarea
          label="Message (optional)"
          placeholder="I'd like to join the team and contribute to this role."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          maxLength={400}
          showCount
          disabled={submitting}
        />

        {error && <p className="text-[13px] text-[var(--danger)]">{error}</p>}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={submitting || openRoles.length === 0}
          >
            {submitting ? 'Sending...' : 'Send Request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
