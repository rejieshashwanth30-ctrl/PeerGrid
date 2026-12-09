import React, { useState } from 'react';
import { Lock, Mail, Phone } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ContactPreferences, Opportunity } from '../../types/domain';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Textarea } from '../ui/Textarea';

interface ContactTarget {
  id: string;
  name: string;
  department: string;
  year: string;
  email?: string;
  phone?: string;
  contactPreferences: ContactPreferences;
}

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
  target: ContactTarget | null;
  opportunity?: Opportunity;
}

export function ContactModal({ open, onClose, target, opportunity }: ContactModalProps) {
  const { sendContactRequest, currentUser } = useApp();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState(
    opportunity
      ? `Hi ${target?.name.split(' ')[0] ?? ''}, I saw your "${opportunity.title}" post and would like to collaborate.`
      : `Hi ${target?.name.split(' ')[0] ?? ''}, I'd love to connect regarding a collaboration.`,
  );

  if (!target) return null;

  const showEmail = target.contactPreferences.showEmail && Boolean(target.email);
  const showPhone = target.contactPreferences.showPhone && Boolean(target.phone);

  const handleSendInApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    const ok = await sendContactRequest({
      recipientStudentId: target.id,
      opportunityId: opportunity?.id,
      channel: 'in_app',
      message:
        message.trim() ||
        `Interested in collaborating with you (${currentUser?.department ?? 'SKCET'}).`,
    });
    setSending(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Contact ${target.name}`}
      description={`${target.department} • ${target.year} Year`}
    >
      <form onSubmit={handleSendInApp} className="space-y-4">
        <div className="space-y-2">
          <div className="text-[12.5px] font-medium text-[var(--text-muted)]">
            Available contact methods
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13.5px]">
            <div className="rounded-lg border border-[var(--border)] px-3 py-2 flex items-center gap-2 bg-[var(--surface-subtle)]">
              <Mail className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              {showEmail ? (
                <a
                  href={`mailto:${target.email}`}
                  className="font-medium text-[var(--accent)] hover:underline truncate"
                >
                  {target.email}
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Email private
                </span>
              )}
            </div>

            <div className="rounded-lg border border-[var(--border)] px-3 py-2 flex items-center gap-2 bg-[var(--surface-subtle)]">
              <Phone className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              {showPhone ? (
                <a
                  href={`tel:${target.phone}`}
                  className="font-medium text-[var(--accent)] hover:underline truncate"
                >
                  {target.phone}
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Phone private
                </span>
              )}
            </div>
          </div>
        </div>

        <Textarea
          label="Send a short collaboration note"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          maxLength={300}
          showCount
          hint="Your name, department, year, and skills will be shared with your request."
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={sending}>
            {sending ? 'Sending...' : 'Send Request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
