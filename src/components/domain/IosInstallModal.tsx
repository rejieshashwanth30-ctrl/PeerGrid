import { Share, PlusSquare } from 'lucide-react';
import { usePwa } from '../../context/PwaContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function IosInstallModal() {
  const { iosGuideOpen, closeIosGuide } = usePwa();

  return (
    <Modal
      open={iosGuideOpen}
      onClose={closeIosGuide}
      title="Install PeerGrid on your iPhone"
      description="Add PeerGrid to your Home Screen for quick standalone access."
      maxWidthClass="max-w-sm"
      footer={
        <Button variant="primary" size="sm" onClick={closeIosGuide}>
          Got it
        </Button>
      }
    >
      <div className="space-y-3 text-[14px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
          <Share className="h-4.5 w-4.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
          <span>
            1. Tap <strong className="text-[var(--text-primary)]">Share</strong> in Safari&apos;s
            toolbar.
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
          <PlusSquare className="h-4.5 w-4.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
          <span>
            2. Tap <strong className="text-[var(--text-primary)]">Add to Home Screen</strong>.
          </span>
        </div>
      </div>
    </Modal>
  );
}
