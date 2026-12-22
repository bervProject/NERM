import React, { useEffect, useRef, useState } from 'react';
import { Badge, Button, Col, FormGroup, Input, Label, Row } from 'reactstrap';
import { TagInput } from './TagInput';
import {
  DATE_FIELDS,
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
  countActive,
  defaultFilters,
} from '../lib/filterState';

export const KEYWORD_DEBOUNCE_MS = 300;

const SORT_OPTIONS = [
  { value: 'updated:desc', label: 'Last updated (newest first)' },
  { value: 'updated:asc', label: 'Last updated (oldest first)' },
  { value: 'created:desc', label: 'Created (newest first)' },
  { value: 'created:asc', label: 'Created (oldest first)' },
  { value: 'title:asc', label: 'Title (A to Z)' },
  { value: 'title:desc', label: 'Title (Z to A)' },
];

const DATE_FIELD_LABELS = { created: 'Created date', updated: 'Updated date' };

// Controlled filter inputs. `filters` is the current filter state, `onChange(next)` receives
// the full next state. Keyword changes are debounced by 300 ms; every other change is
// emitted immediately and resets the page to 1. `onClear()` is optional; by default the
// panel emits the default filters.
export function FilterPanel({ filters, onChange, onClear, tagSuggestions = [] }) {
  const [keyword, setKeyword] = useState(filters.keyword);
  const timer = useRef(null);
  const latest = useRef({ filters, onChange });
  latest.current = { filters, onChange };

  // Follow external changes (clear, URL navigation).
  useEffect(() => {
    setKeyword(filters.keyword);
  }, [filters.keyword]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const emit = (patch) => onChange({ ...filters, ...patch, page: 1 });

  const handleKeyword = (e) => {
    const value = e.target.value;
    setKeyword(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const { filters: current, onChange: notify } = latest.current;
      if (value !== current.keyword) notify({ ...current, keyword: value, page: 1 });
    }, KEYWORD_DEBOUNCE_MS);
  };

  const handleSort = (e) => {
    const [sortBy, sortDir] = e.target.value.split(':');
    emit({ sortBy, sortDir });
  };

  const handlePageSize = (e) => {
    const raw = e.target.value;
    if (!/^\d+$/.test(raw)) return;
    const n = Math.min(MAX_PAGE_SIZE, Math.max(MIN_PAGE_SIZE, Number(raw)));
    emit({ pageSize: n });
  };

  const handleClear = () => {
    clearTimeout(timer.current);
    setKeyword(defaultFilters.keyword);
    if (onClear) onClear();
    else onChange({ ...defaultFilters, tags: [] });
  };

  const active = countActive(filters);

  return (
    <section aria-label="Filter notes" className="filter-panel card card-body mb-3">
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h2 className="h5 mb-0">
          Filters{' '}
          {active > 0 && (
            <Badge color="primary" pill aria-label={`${active} active filters`}>
              {active}
            </Badge>
          )}
        </h2>
        <Button type="button" color="link" size="sm" onClick={handleClear} disabled={active === 0}>
          Clear filters
        </Button>
      </div>
      <Row>
        <Col xs="12" md="6">
          <FormGroup>
            <Label for="filter-keyword">Keyword</Label>
            <Input
              id="filter-keyword"
              type="search"
              value={keyword}
              placeholder="Search title and content"
              autoComplete="off"
              onChange={handleKeyword}
            />
          </FormGroup>
        </Col>
        <Col xs="12" md="6">
          <FormGroup>
            <Label for="filter-tags">Tags</Label>
            <TagInput
              id="filter-tags"
              value={filters.tags}
              suggestions={tagSuggestions}
              onChange={(tags) => emit({ tags })}
            />
          </FormGroup>
        </Col>
        <Col xs="6" md="3">
          <FormGroup>
            <Label for="filter-tag-mode">Tag match</Label>
            <Input
              id="filter-tag-mode"
              type="select"
              value={filters.tagMode}
              onChange={(e) => emit({ tagMode: e.target.value })}
            >
              <option value="any">Any selected tag</option>
              <option value="all">All selected tags</option>
            </Input>
          </FormGroup>
        </Col>
        <Col xs="6" md="3">
          <FormGroup>
            <Label for="filter-date-field">Date field</Label>
            <Input
              id="filter-date-field"
              type="select"
              value={filters.dateField}
              onChange={(e) => emit({ dateField: e.target.value })}
            >
              {DATE_FIELDS.map((f) => (
                <option key={f} value={f}>
                  {DATE_FIELD_LABELS[f]}
                </option>
              ))}
            </Input>
          </FormGroup>
        </Col>
        <Col xs="6" md="3">
          <FormGroup>
            <Label for="filter-from">From</Label>
            <Input
              id="filter-from"
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => emit({ from: e.target.value })}
            />
          </FormGroup>
        </Col>
        <Col xs="6" md="3">
          <FormGroup>
            <Label for="filter-to">To</Label>
            <Input
              id="filter-to"
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => emit({ to: e.target.value })}
            />
          </FormGroup>
        </Col>
        <Col xs="12" sm="8" md="6">
          <FormGroup className="mb-0">
            <Label for="filter-sort">Sort by</Label>
            <Input
              id="filter-sort"
              type="select"
              value={`${filters.sortBy}:${filters.sortDir}`}
              onChange={handleSort}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Input>
          </FormGroup>
        </Col>
        <Col xs="12" sm="4" md="3">
          <FormGroup className="mb-0">
            <Label for="filter-page-size">Notes per page</Label>
            <Input
              id="filter-page-size"
              type="number"
              min={MIN_PAGE_SIZE}
              max={MAX_PAGE_SIZE}
              value={filters.pageSize}
              onChange={handlePageSize}
            />
          </FormGroup>
        </Col>
      </Row>
    </section>
  );
}

export default FilterPanel;
