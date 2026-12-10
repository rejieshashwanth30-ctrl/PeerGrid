import { useEffect, useState } from 'react';
import { Calendar, FileText, Plus, Trash2, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CreatePostSheet } from '../components/domain/CreatePostSheet';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { CardSkeleton } from '../components/ui/Skeleton';
import { useApp } from '../context/AppContext';
import { apiClient } from '../services/apiClient';
import type { Opportunity } from '../types/domain';
import { formatShortDate } from '../utils/date';

type PostTab = 'active' | 'expired';

export function MyPostsPage() {
  const { closeOpportunity, deleteOpportunity } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<PostTab>('active');
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const [postSheetOpen, setPostSheetOpen] = useState(false);

  const [activePosts, setActivePosts] = useState<Opportunity[]>([]);
  const [expiredPosts, setExpiredPosts] = useState<Opportunity[]>([]);
  const [activeTotal, setActiveTotal] = useState(0);
  const [expiredTotal, setExpiredTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);

    Promise.all([
      apiClient.getOpportunities({ mine: true, status: 'active', page: 1, limit: 30 }, controller.signal),
      apiClient.getOpportunities({ mine: true, status: 'expired', page: 1, limit: 30 }, controller.signal),
    ])
      .then(([activeRes, expiredRes]) => {
        setActivePosts(activeRes.opportunities);
        setActiveTotal(activeRes.total);
        setExpiredPosts(expiredRes.opportunities);
        setExpiredTotal(expiredRes.total);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFetchError("We're having trouble loading this right now. Please try again.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [reloadNonce]);

  const displayedPosts = tab === 'active' ? activePosts : expiredPosts;

  return (
    <div className="space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">My Posts</h1>
          <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
            Manage Invites and Interested posts you have created.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => setPostSheetOpen(true)}
          leftIcon={<Plus className="h-4 w-4" />}
          className="shrink-0 w-full sm:w-auto"
        >
          Create Post
        </Button>
      </header>

      {/* Tabs */}
      <div className="border-b border-[var(--border)] flex items-center gap-6" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          onClick={() => setTab('active')}
          className={`pb-2.5 text-[14px] font-medium border-b-2 transition-colors cursor-pointer ${
            tab === 'active'
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Active ({activeTotal})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'expired'}
          onClick={() => setTab('expired')}
          className={`pb-2.5 text-[14px] font-medium border-b-2 transition-colors cursor-pointer ${
            tab === 'expired'
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Expired ({expiredTotal})
        </button>
      </div>

      {loading && displayedPosts.length === 0 ? (
        <div className="space-y-3.5">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : fetchError && displayedPosts.length === 0 ? (
        <ErrorState onRetry={() => setReloadNonce((n) => n + 1)} />
      ) : displayedPosts.length > 0 ? (
        <div className="space-y-3.5">
          {displayedPosts.map((post) => (
            <article
              key={post.id}
              className="surface-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${
                      post.postKind === 'INTERESTED'
                        ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                        : 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent-border)]'
                    }`}
                  >
                    {post.postKind === 'INTERESTED' ? 'Interested' : 'Invite'}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-[var(--surface-secondary)] border border-[var(--border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
                    {post.type}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium capitalize ${
                      post.status === 'active'
                        ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                        : 'bg-[var(--surface-secondary)] text-[var(--text-muted)] border-[var(--border)]'
                    }`}
                  >
                    {post.status}
                  </span>
                </div>

                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                  {post.title}
                </h2>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    Created {formatShortDate(post.createdAt)}
                  </span>
                  <span>Expires {formatShortDate(post.expiresAt)}</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                    <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    {post.interestedCount} interested
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link to={`/opportunities/${post.id}`}>
                  <Button variant="secondary" size="sm">
                    View
                  </Button>
                </Link>
                {post.status === 'active' && (
                  <>
                    <Link to={`/opportunities/${post.id}/edit`}>
                      <Button variant="secondary" size="sm">
                        Edit
                      </Button>
                    </Link>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={acting}
                      onClick={() => setConfirmCloseId(post.id)}
                    >
                      Close
                    </Button>
                  </>
                )}
                <Button
                  variant="danger"
                  size="sm"
                  disabled={acting}
                  onClick={() => setConfirmDeleteId(post.id)}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                >
                  Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title={
            tab === 'active'
              ? "You haven't created any posts yet."
              : 'No expired or closed posts.'
          }
          description={
            tab === 'active'
              ? 'Post an Invite to find teammates, or announce that you are Interested.'
              : 'Closed or expired posts will appear here for reference.'
          }
          actionLabel={tab === 'active' ? 'Create a Post' : undefined}
          onAction={tab === 'active' ? () => navigate('/opportunities/new') : undefined}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmCloseId)}
        onClose={() => {
          if (!acting) setConfirmCloseId(null);
        }}
        onConfirm={async () => {
          if (!confirmCloseId || acting) return;
          setActing(true);
          const ok = await closeOpportunity(confirmCloseId);
          setActing(false);
          setConfirmCloseId(null);
          if (ok) {
            setReloadNonce((n) => n + 1);
          }
        }}
        title="Close post?"
        message="Closing this post will hide it from active listings and move it to the Expired tab."
        confirmLabel={acting ? 'Closing...' : 'Close Post'}
        destructive
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => {
          if (!acting) setConfirmDeleteId(null);
        }}
        onConfirm={async () => {
          if (!confirmDeleteId || acting) return;
          setActing(true);
          const ok = await deleteOpportunity(confirmDeleteId);
          setActing(false);
          setConfirmDeleteId(null);
          if (ok) {
            setReloadNonce((n) => n + 1);
          }
        }}
        title="Delete post permanently?"
        message="This permanently removes your post from PeerGrid and cannot be undone."
        confirmLabel={acting ? 'Deleting...' : 'Delete Post'}
        destructive
      />

      <CreatePostSheet open={postSheetOpen} onClose={() => setPostSheetOpen(false)} />
    </div>
  );
}
