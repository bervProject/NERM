import React from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, CardBody, CardFooter, CardText, CardTitle } from 'reactstrap';
import { splitHighlight } from '../lib/highlight';

const EXCERPT_LENGTH = 160;

function makeExcerpt(text) {
  const source = text == null ? '' : String(text);
  return source.length > EXCERPT_LENGTH ? `${source.slice(0, EXCERPT_LENGTH).trimEnd()}…` : source;
}

function Highlighted({ text, keyword }) {
  return splitHighlight(text, keyword).map((segment, index) =>
    segment.match
      ? <mark key={index}>{segment.text}</mark>
      : <React.Fragment key={index}>{segment.text}</React.Fragment>
  );
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

// Card for a single note. Tag badges are buttons that call onTagClick(tag);
// the delete button calls onDelete(note).
export function NoteCard({ note, keyword = '', onTagClick, onDelete }) {
  const tags = Array.isArray(note.tags) ? note.tags : [];

  return (
    <Card className="note-card h-100">
      <CardBody>
        <CardTitle tag="h5">
          <Highlighted text={note.title} keyword={keyword} />
        </CardTitle>
        <CardText>
          <Highlighted text={makeExcerpt(note.description)} keyword={keyword} />
        </CardText>
        {tags.length > 0 && (
          <div className="mb-2">
            {tags.map(tag => (
              <Badge
                key={tag}
                color="secondary"
                className="me-1"
                tag="button"
                type="button"
                style={{ border: 0, cursor: 'pointer' }}
                aria-label={`Filter by tag ${tag}`}
                onClick={() => onTagClick && onTagClick(tag)}
              >
                {tag}
              </Badge>
            ))}
          </div>
        )}
        <small className="text-muted d-block">Created: {formatDate(note.createDateTimeOffset)}</small>
        <small className="text-muted d-block">Updated: {formatDate(note.updateDateTimeOffset)}</small>
      </CardBody>
      <CardFooter className="d-flex gap-2">
        <Link to={`/note-form/${note.id}`} className="btn btn-warning btn-sm">Edit</Link>
        <Button color="danger" size="sm" onClick={() => onDelete && onDelete(note)}>Delete</Button>
      </CardFooter>
    </Card>
  );
}
