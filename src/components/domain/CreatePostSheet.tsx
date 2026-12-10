import { Handshake, Sparkles, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../ui/Modal';

interface CreatePostSheetProps {
  open: boolean;
  onClose: () => void;
}

export function CreatePostSheet({ open, onClose }: CreatePostSheetProps) {
  const navigate = useNavigate();

  const choose = (kind: 'INVITE' | 'INTERESTED') => {
    onClose();
    navigate(`/opportunities/new?kind=${kind}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="What are you posting?"
      description="Create a structured team room, invite collaborators, or announce your interest."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            onClose();
            navigate('/teams/new');
          }}
          className="w-full text-left surface-card-interactive p-4 flex items-start gap-3.5 border-[var(--accent-border)] cursor-pointer"
        >
          <span className="h-10 w-10 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
            <UsersRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <div className="text-[15px] font-semibold text-[var(--text-primary)]">
              Create a Team
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-snug">
              Define exact roles and member counts, then notify LetJoin students.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => choose('INVITE')}
          className="w-full text-left surface-card-interactive p-4 flex items-start gap-3.5 cursor-pointer"
        >
          <span className="h-10 w-10 rounded-lg bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--accent-border)] flex items-center justify-center shrink-0">
            <Handshake className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <div className="text-[15px] font-semibold text-[var(--text-primary)]">Invite</div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-snug">
              Looking for teammates or collaborators for a hackathon, research, or project.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => choose('INTERESTED')}
          className="w-full text-left surface-card-interactive p-4 flex items-start gap-3.5 cursor-pointer"
        >
          <span className="h-10 w-10 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <div className="text-[15px] font-semibold text-[var(--text-primary)]">
              I&apos;m Interested
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-snug">
              Announce your skills and availability so teams with Invites can find and notify you.
            </p>
          </div>
        </button>
      </div>
    </Modal>
  );
}
