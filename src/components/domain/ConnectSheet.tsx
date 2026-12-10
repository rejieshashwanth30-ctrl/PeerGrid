import React, { useEffect, useState } from 'react';
import { Lock, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import type { ConnectActionResponse, ContactPreferences, Opportunity } from '../../types/domain';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Textarea } from '../ui/Textarea';

interface ContactTarget {
  id: string;
  name: string;
  department: string;
  year: string;
  email?: string;
  contactPreferences: ContactPreferences;
}

interface ConnectSheetProps {
  open: boolean;
  onClose: () => void;
  target: ContactTarget | null;
  opportunity?: Opportunity;
}

export function ConnectSheet({ open, onClose, target, opportunity }: ConnectSheetProps) {
  const { sendContactRequest, currentUser } = useApp();
  const [loadingActions, setLoadingActions] = useState(false);
  const [connectInfo, setConnectInfo] = useState<ConnectActionResponse | null>(null);
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open || !target) return;
    setMessage(
      opportunity
        ? `Hi ${target.name.split(' ')[0]}, I saw "${opportunity.title}" on PeerGrid and would like to connect.`
        : `Hi ${target.name.split(' ')[0]}, I'd love to connect for a collaboration on PeerGrid.`,
    );
    setShowNoteForm(false);

    const controller = new AbortController();
    setLoadingActions(true);
    apiClient
      .getStudentConnectOptions(target.id, controller.signal)
      .then((res) => setConnectInfo(res))
      .catch(() => {
        if (!controller.signal.aborted) {
          setConnectInfo({
            studentId: target.id,
            name: target.name,
            canEmail: Boolean(target.contactPreferences.showEmail && target.email),
            email: target.contactPreferences.showEmail ? target.email : undefined,
            canCall: false,
            canWhatsApp: false,
          });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingActions(false);
      });

    return () => {
      controller.abort();
    };
  }, [open, target, opportunity]);

  if (!target) return null;

  const firstName = target.name.split(' ')[0] || target.name;

  const logExternalChannel = (channel: 'phone' | 'whatsapp' | 'email') => {
    apiClient
      .createConnection({
        receiverId: target.id,
        opportunityId: opportunity?.id,
        status: 'PENDING',
      })
      .catch(() => {});
    // Record light non-blocking interest when connecting from a post
    if (opportunity && channel !== 'email') {
      // Optional lightweight sync handled silently
    }
  };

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

  const hasDirectMethod = Boolean(
    connectInfo?.canCall || connectInfo?.canWhatsApp || connectInfo?.canEmail,
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Connect with ${firstName}`}
      description={`${target.department} • ${target.year} Year`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {loadingActions ? (
          <div className="space-y-2.5">
            <div className="h-11 rounded-lg bg-[var(--surface-secondary)] animate-pulse" />
            <div className="h-11 rounded-lg bg-[var(--surface-secondary)] animate-pulse" />
          </div>
        ) : (
          <div className="space-y-2.5">
            {connectInfo?.canCall && connectInfo.telHref && (
              <a
                href={connectInfo.telHref}
                onClick={() => logExternalChannel('phone')}
                className="flex items-center justify-center gap-2.5 w-full min-h-[46px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[14.5px] font-semibold transition-colors"
              >
                <Phone className="h-4.5 w-4.5" aria-hidden="true" />
                <span>Call</span>
              </a>
            )}

            {connectInfo?.canWhatsApp && connectInfo.whatsappHref && (
              <a
                href={connectInfo.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => logExternalChannel('whatsapp')}
                className="flex items-center justify-center gap-2.5 w-full min-h-[46px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface-secondary)] hover:bg-[var(--surface)] text-[var(--text-primary)] text-[14.5px] font-semibold transition-colors"
              >
                <MessageCircle className="h-4.5 w-4.5 text-[var(--success)]" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            )}

            {connectInfo?.canEmail && connectInfo.email && (
              <a
                href={`mailto:${connectInfo.email}`}
                onClick={() => logExternalChannel('email')}
                className="flex items-center justify-center gap-2.5 w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-secondary)] text-[var(--text-primary)] text-[14px] font-medium transition-colors"
              >
                <Mail className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                <span>Email ({connectInfo.email})</span>
              </a>
            )}

            {!hasDirectMethod && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 flex items-center gap-2.5 text-[13.5px] text-[var(--text-muted)]">
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Direct phone/WhatsApp unavailable. Send a PeerGrid connection request below.</span>
              </div>
            )}
          </div>
        )}

        {!showNoteForm ? (
          <div className="pt-1 flex flex-col gap-2">
            <Button
              type="button"
              variant={hasDirectMethod ? 'secondary' : 'primary'}
              size="md"
              fullWidth
              onClick={() => setShowNoteForm(true)}
              leftIcon={<Send className="h-4 w-4" />}
            >
              Send Connection Request
            </Button>
            <Button type="button" variant="ghost" size="md" fullWidth onClick={onClose}>
              Cancel
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSendInApp} className="space-y-3 pt-2 border-t border-[var(--border)]">
            <Textarea
              label="Collaboration note"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              maxLength={300}
              showCount
              hint="Your name, department, year, and skills will be shared."
            />
            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={onClose} disabled={sending}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={sending}>
                {sending ? 'Sending...' : 'Send Request'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
