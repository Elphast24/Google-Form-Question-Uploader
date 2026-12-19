import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  FileText,
  PencilLine,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { getUserDrafts, deleteDraft } from '@/services/api';
import type { UserDraft } from '@/types/api';
import { Button } from '@/components/shared/Button';
import DraftSkeleton from '@/components/shared/DraftSkeleton';
import { useGSAPAnimation } from '@/hooks/useGSAPAnimation';
import '../styles/global.css';

interface DeleteDialogState {
  open: boolean;
  draft: UserDraft | null;
}

const Drafts = () => {
  const navigate = useNavigate();
  const [drafts, setDrafts] = useState<UserDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>({
    open: false,
    draft: null,
  });
  const { reduceMotion } = useGSAPAnimation();

  useEffect(() => {
    let active = true;

    const fetchDrafts = async () => {
      try {
        const response = await getUserDrafts();
        if (active) {
          setDrafts(response.drafts || []);
        }
      } catch (error) {
        if (active) {
          setError(
            error instanceof Error
              ? error.message
              : 'Could not load your drafts.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchDrafts();

    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    return value
      ? drafts.filter((draft) => draft.title.toLowerCase().includes(value))
      : drafts;
  }, [drafts, query]);

  const dateLabel = (date: string) => {
    const parsed = new Date(date);
    return date && !Number.isNaN(parsed.getTime())
      ? parsed.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : 'Date unavailable';
  };

  const handleEdit = (draft: UserDraft) => {
    navigate('/preview', {
      state: {
        questions: draft.questions,
        fileName: draft.title,
        draftId: draft.id,
      },
    });
  };

  const openDeleteDialog = (draft: UserDraft) => {
    setDeleteDialog({ open: true, draft });
  };

  const closeDeleteDialog = () => {
    if (deletingId) return;
    setDeleteDialog({ open: false, draft: null });
  };

  const confirmDelete = async () => {
    const draftId = deleteDialog.draft?.id;
    if (!draftId) return;

    try {
      setDeletingId(draftId);
      await deleteDraft(draftId);
      setDrafts((prev) => prev.filter((draft) => draft.id !== draftId));
      setDeleteDialog({ open: false, draft: null });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Failed to delete draft. Please try again.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return <DraftSkeleton />;
  }

  return (
    <main className="page-maritime library-page">
      <div className="library-shell">
        <section className="library-hero drafts-hero">
          <div className="library-hero-copy">
            <div className="library-breadcrumb">
              <span>Workspace</span>
              <i />
              My Drafts
            </div>
            <h1>
              Pick up where you left off,<br />
              <em>without losing momentum.</em>
            </h1>
            <p>
              Every autosaved draft stays ready for quick edits before you
              publish to Google Forms.
            </p>
          </div>

          <div className="library-hero-aside" aria-label="Drafts available">
            <div className="library-count">{drafts.length.toString().padStart(2, '0')}</div>
            <div className="library-count-label">
              DRAFT{drafts.length === 1 ? '' : 'S'}
              <br />
              SAVED
            </div>
            <div className="library-aside-rule" />
            <Button onClick={() => navigate('/')} leftIcon={<Plus size={17} />}>
              New form
            </Button>
          </div>

          <div className="library-hero-mark" aria-hidden="true">
            <FileText size={96} strokeWidth={0.8} />
          </div>
        </section>

        {error && (
          <div className="library-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              Dismiss
            </button>
          </div>
        )}

        <section className="library-listing">
          <div className="library-listing-head">
            <div>
              <span className="library-section-label">DRAFT LIBRARY</span>
              <h2>{query ? 'Search results' : 'Latest saved drafts'}</h2>
            </div>

            {drafts.length > 0 && (
              <div className="library-search">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Find a draft"
                  aria-label="Search drafts by title"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                  >
                    x
                  </button>
                )}
              </div>
            )}
          </div>

          {filtered.length > 0 ? (
            <div className="library-grid">
              {filtered.map((draft, index) => (
                <article
                  className="library-card"
                  key={draft.id}
                  style={{
                    animationDelay: reduceMotion
                      ? '0ms'
                      : `${Math.min(index, 8) * 45}ms`,
                  }}
                >
                  <div className="library-card-top">
                    <span className="library-card-icon">
                      <FileText size={20} />
                    </span>
                    <span className="library-date">
                      <CalendarDays size={14} />
                      {dateLabel(draft.updatedAt)}
                    </span>
                  </div>

                  <div className="library-card-copy">
                    <span className="library-card-overline">SAVED DRAFT</span>
                    <h3 title={draft.title}>{draft.title}</h3>
                    <div className="library-id">
                      Questions
                      <span>
                        {draft.questionCount} item
                        {draft.questionCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  <div className="library-card-actions">
                    <div className="library-action-row">
                      <div className="library-action-copy">
                        <strong>Edit</strong>
                        <span>Continue refining</span>
                      </div>
                      <button
                        type="button"
                        className="library-icon-button"
                        onClick={() => handleEdit(draft)}
                        aria-label={`Edit ${draft.title}`}
                      >
                        <PencilLine size={16} />
                      </button>
                      <button
                        type="button"
                        className="library-icon-button"
                        onClick={() => handleEdit(draft)}
                        aria-label={`Open ${draft.title}`}
                      >
                        <ArrowUpRight size={16} />
                      </button>
                    </div>

                    <div className="library-action-row draft-action-row--danger">
                      <div className="library-action-copy">
                        <strong>Delete</strong>
                        <span>Remove draft permanently</span>
                      </div>
                      <button
                        type="button"
                        className="library-icon-button draft-delete-button"
                        onClick={() => openDeleteDialog(draft)}
                        aria-label={`Delete ${draft.title}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="library-empty">
              <div className="library-empty-symbol">
                <FileText size={25} />
              </div>
              <h3>{query ? 'No drafts match that search' : 'No drafts saved yet'}</h3>
              <p>
                {query
                  ? 'Try a different title or clear your search.'
                  : 'Start a form and autosave will keep your progress here for later editing.'}
              </p>
              {query ? (
                <button
                  className="library-clear"
                  type="button"
                  onClick={() => setQuery('')}
                >
                  Clear search
                </button>
              ) : (
                <Button
                  onClick={() => navigate('/')}
                  leftIcon={<Plus size={17} />}
                >
                  Create your first draft
                </Button>
              )}
            </div>
          )}
        </section>
      </div>

      {deleteDialog.open && deleteDialog.draft && (
        <div className="draft-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="draft-delete-title">
          <div className="draft-modal-panel">
            <h3 id="draft-delete-title">Delete draft?</h3>
            <p>
              <strong>{deleteDialog.draft.title}</strong> will be removed permanently.
              This action cannot be undone.
            </p>
            <div className="draft-modal-actions">
              <Button
                variant="ghost"
                onClick={closeDeleteDialog}
                disabled={Boolean(deletingId)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={confirmDelete}
                loading={Boolean(deletingId)}
                disabled={Boolean(deletingId)}
                className="draft-modal-delete"
              >
                Delete Draft
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default Drafts;