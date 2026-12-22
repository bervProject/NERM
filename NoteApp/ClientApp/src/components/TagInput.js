import React, { useId, useState } from 'react';
import { Badge, Input } from 'reactstrap';
import { addTag } from '../lib/tags';

// Free-text tag editor. Enter (or comma) adds the typed tag, each tag has a remove
// button, and `suggestions` populate a datalist. Duplicates and empty values are
// ignored by addTag.
export function TagInput({ id, value = [], onChange, suggestions = [], disabled = false }) {
  const [text, setText] = useState('');
  const generatedId = useId();
  const inputId = id || `tag-input-${generatedId}`;
  const listId = `${inputId}-suggestions`;

  const commit = () => {
    const next = addTag(value, text);
    if (next.length !== value.length) onChange(next);
    setText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      // Prevent the surrounding form from submitting.
      e.preventDefault();
      commit();
    }
  };

  const remove = (tag) => onChange(value.filter((t) => t !== tag));

  return (
    <div className="tag-input">
      <Input
        id={inputId}
        type="text"
        value={text}
        list={listId}
        placeholder="Type a tag and press Enter"
        autoComplete="off"
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <datalist id={listId}>
        {suggestions
          .filter((s) => !value.includes(s))
          .map((s) => (
            <option key={s} value={s} />
          ))}
      </datalist>
      {value.length > 0 && (
        <ul className="list-unstyled d-flex flex-wrap gap-2 mt-2 mb-0">
          {value.map((tag) => (
            <li key={tag}>
              <Badge color="secondary" className="d-inline-flex align-items-center">
                {tag}
                <button
                  type="button"
                  className="btn-close ms-2"
                  aria-label={`Remove tag ${tag}`}
                  disabled={disabled}
                  onClick={() => remove(tag)}
                />
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default TagInput;
