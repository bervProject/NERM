import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { TagInput } from './TagInput';
import { useToast } from './Toasts';
import { getNote, listTags, saveNote } from '../lib/noteApi';

function NoteForm() {
    const { id } = useParams();
    const navigate = useNavigate();
    const toast = useToast();

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [tags, setTags] = useState([]);
    const [suggestions, setSuggestions] = useState([]);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(Boolean(id));
    const [loadError, setLoadError] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const submittingRef = useRef(false);

    useEffect(() => {
        const controller = new AbortController();
        listTags(controller.signal)
            .then((result) => setSuggestions(Array.isArray(result) ? result : []))
            .catch(() => { /* suggestions are optional */ });
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!id) {
            setLoading(false);
            setLoadError(false);
            return undefined;
        }
        const controller = new AbortController();
        setLoading(true);
        setLoadError(false);
        getNote(id, controller.signal)
            .then((data) => {
                setTitle(data.title ?? '');
                setDescription(data.description ?? '');
                setTags(data.tags ?? []);
                setLoading(false);
            })
            .catch((err) => {
                if (err?.name === 'AbortError') return;
                setLoadError(true);
                setLoading(false);
            });
        return () => controller.abort();
    }, [id]);

    const validate = () => {
        const next = {};
        if (!title.trim()) next.title = 'Title is required.';
        if (!description.trim()) next.description = 'Description is required.';
        return next;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submittingRef.current) return;
        const next = validate();
        setErrors(next);
        if (Object.keys(next).length > 0) return;

        submittingRef.current = true;
        setSubmitting(true);
        try {
            await saveNote({ id, title, description, tags });
            toast.success(id ? 'Note updated.' : 'Note created.');
            navigate('/note-list', { replace: true });
        } catch (err) {
            toast.error('Could not save the note. Please try again.');
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const heading = <h1>{id ? `Update Note ${id}` : 'Create Note'}</h1>;

    if (loading) {
        return (
            <div>
                {heading}
                <div role="status" className="d-flex align-items-center gap-2">
                    <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                    <span>Loading note...</span>
                </div>
            </div>
        );
    }

    if (loadError) {
        return (
            <div>
                {heading}
                <div className="alert alert-danger" role="alert">
                    Could not load this note. <Link to="/note-list">Back to notes</Link>
                </div>
            </div>
        );
    }

    return (
        <div>
            {heading}
            <div className="card">
                <div className="card-body">
                    <form onSubmit={handleSubmit} noValidate>
                        <div className="form-group mt-2">
                            <label htmlFor="note-title" className="form-label">Title</label>
                            <input
                                type="text"
                                id="note-title"
                                className={`form-control${errors.title ? ' is-invalid' : ''}`}
                                placeholder="Enter title"
                                aria-required="true"
                                aria-invalid={errors.title ? 'true' : undefined}
                                aria-describedby={errors.title ? 'note-title-error' : undefined}
                                value={title}
                                disabled={submitting}
                                onChange={(e) => setTitle(e.target.value)}
                            />
                            {errors.title && (
                                <div id="note-title-error" className="invalid-feedback">{errors.title}</div>
                            )}
                        </div>
                        <div className="form-group mt-2">
                            <label htmlFor="note-description" className="form-label">Description</label>
                            <textarea
                                id="note-description"
                                className={`form-control${errors.description ? ' is-invalid' : ''}`}
                                placeholder="Description"
                                aria-required="true"
                                aria-invalid={errors.description ? 'true' : undefined}
                                aria-describedby={errors.description ? 'note-description-error' : undefined}
                                value={description}
                                disabled={submitting}
                                onChange={(e) => setDescription(e.target.value)}
                            />
                            {errors.description && (
                                <div id="note-description-error" className="invalid-feedback">{errors.description}</div>
                            )}
                        </div>
                        <div className="form-group mt-2">
                            <label htmlFor="note-tags" className="form-label">Tags</label>
                            <TagInput
                                id="note-tags"
                                value={tags}
                                onChange={setTags}
                                suggestions={suggestions}
                                disabled={submitting}
                            />
                        </div>
                        <div className="mt-3">
                            <button type="submit" className="btn btn-primary" disabled={submitting}>
                                {submitting ? 'Saving...' : 'Submit'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}

export { NoteForm };
