import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, Col, Pagination, PaginationItem, PaginationLink, Row, Spinner } from 'reactstrap';
import { FilterPanel } from './FilterPanel';
import { NoteCard } from './NoteCard';
import { DeleteModal } from './DeleteModal';
import { useToast } from './Toasts';
import { defaultFilters, parseFilters, serializeFilters } from '../lib/filterState';
import { addTag } from '../lib/tags';
import { deleteNote, listNotes, listTags } from '../lib/noteApi';

function hasContentFilters(f) {
  return f.keyword !== '' || f.tags.length > 0 || f.from !== '' || f.to !== '';
}

export function NoteList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const query = searchParams.toString();
  const filters = useMemo(() => parseFilters(new URLSearchParams(query)), [query]);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [tagSuggestions, setTagSuggestions] = useState([]);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const controllerRef = useRef(null);

  const applyFilters = useCallback((next, replace = false) => {
    setSearchParams(serializeFilters(next), { replace });
  }, [setSearchParams]);

  // Fetch notes; abort the previous request and discard stale responses.
  useEffect(() => {
    if (controllerRef.current) controllerRef.current.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);

    listNotes(filters, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult(data);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });

    return () => controller.abort();
  }, [filters, reloadToken]);

  // Tag suggestions (refreshed after a delete, since a tag may disappear).
  useEffect(() => {
    const controller = new AbortController();
    listTags(controller.signal)
      .then((tags) => {
        if (!controller.signal.aborted && Array.isArray(tags)) setTagSuggestions(tags);
      })
      .catch(() => { /* suggestions are optional */ });
    return () => controller.abort();
  }, [reloadToken]);

  const items = result && Array.isArray(result.items) ? result.items : [];
  const total = result ? result.total : 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));

  // Requested page is beyond the last page: move to the last one.
  useEffect(() => {
    if (!loading && !error && result && items.length === 0 && total > 0 && filters.page > totalPages) {
      applyFilters({ ...filters, page: totalPages }, true);
    }
  }, [loading, error, result, items.length, total, totalPages, filters, applyFilters]);

  const goToPage = (page) => {
    if (page < 1 || page > totalPages || page === filters.page) return;
    applyFilters({ ...filters, page });
  };

  const handleTagClick = (tag) => {
    const tags = addTag(filters.tags, tag);
    if (tags.length === filters.tags.length) return;
    applyFilters({ ...filters, tags, page: 1 });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteNote(pendingDelete.id);
      toast.success(`Deleted "${pendingDelete.title}"`);
      setPendingDelete(null);
      if (items.length === 1 && filters.page > 1) {
        applyFilters({ ...filters, page: filters.page - 1 }, true);
      }
      setReloadToken((n) => n + 1);
    } catch (err) {
      toast.error('Could not delete the note. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const showInitialSpinner = loading && !result;

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Notes</h1>
        <Link to="/note-form" className="btn btn-primary">New note</Link>
      </div>

      <FilterPanel
        filters={filters}
        onChange={applyFilters}
        tagSuggestions={tagSuggestions}
      />

      <div aria-live="polite" className="mb-2 text-muted">
        {!error && result && !showInitialSpinner && (
          <span>{total} {total === 1 ? 'note' : 'notes'} found</span>
        )}
      </div>

      {error && (
        <Alert color="danger" className="d-flex flex-wrap gap-2 justify-content-between align-items-center">
          <span>Could not load notes. Please try again.</span>
          <Button color="danger" outline size="sm" onClick={() => setReloadToken((n) => n + 1)}>
            Retry
          </Button>
        </Alert>
      )}

      {showInitialSpinner && (
        <div className="text-center my-5">
          <Spinner role="status" aria-label="Loading notes" />
        </div>
      )}

      {!error && result && (
        <div style={{ opacity: loading ? 0.6 : 1 }} aria-busy={loading}>
          {loading && (
            <div className="text-center mb-2">
              <Spinner size="sm" role="status" aria-label="Loading notes" />
            </div>
          )}
          {items.length === 0 && total === 0 && !loading ? (
            hasContentFilters(filters) ? (
              <Alert color="info" className="d-flex flex-wrap gap-2 justify-content-between align-items-center">
                <span>No notes match your filters. Try changing or clearing them.</span>
                <Button
                  color="info"
                  outline
                  size="sm"
                  onClick={() => applyFilters({ ...defaultFilters, tags: [] })}
                >
                  Reset all filters
                </Button>
              </Alert>
            ) : (
              <Alert color="info">
                You have no notes yet. <Link to="/note-form">Create your first note</Link>.
              </Alert>
            )
          ) : (
            <Row xs="1" md="2" lg="3" className="g-3">
              {items.map((note) => (
                <Col key={note.id}>
                  <NoteCard
                    note={note}
                    keyword={filters.keyword}
                    onTagClick={handleTagClick}
                    onDelete={setPendingDelete}
                  />
                </Col>
              ))}
            </Row>
          )}
        </div>
      )}

      {!error && result && totalPages > 1 && (
        <nav aria-label="Notes pages" className="mt-4 d-flex justify-content-center">
          <Pagination className="mb-0">
            <PaginationItem disabled={filters.page <= 1}>
              <PaginationLink
                previous
                href="#"
                aria-label="Previous page"
                onClick={(e) => { e.preventDefault(); goToPage(filters.page - 1); }}
              />
            </PaginationItem>
            <PaginationItem active>
              <PaginationLink href="#" onClick={(e) => e.preventDefault()}>
                Page {filters.page} of {totalPages}
              </PaginationLink>
            </PaginationItem>
            <PaginationItem disabled={filters.page >= totalPages}>
              <PaginationLink
                next
                href="#"
                aria-label="Next page"
                onClick={(e) => { e.preventDefault(); goToPage(filters.page + 1); }}
              />
            </PaginationItem>
          </Pagination>
        </nav>
      )}

      <DeleteModal
        note={pendingDelete}
        isOpen={pendingDelete !== null}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

export default NoteList;
