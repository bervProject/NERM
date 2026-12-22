# Design Document

## Overview

This design implements GitHub issues #31 (remake the UI, make it more interactive) and #57 (complex search filter) for NERM.

Backend: `GET /note` gains tag, date range, sort, and pagination parameters and returns a paged envelope. A new `GET /note/tags` endpoint returns distinct tags. Request parsing and validation live in a pure `NoteQuery` model, separate from the controller and Mongo access, so they can be tested directly.

Frontend: the list and form views are rebuilt with reactstrap (already a dependency). Filter state lives in the URL query string, and pure helper modules handle URL serialization, highlighting, and tag handling.

### Key Decisions

| Decision | Choice | Reason |
|---|---|---|
| Response shape of `GET /note` | `{ items, total, page, pageSize }` | Requirements 2.4 needs total count. The only consumer is Note_UI, which is updated in the same change. |
| Keyword matching | Case-insensitive `BsonRegularExpression` built from `Regex.Escape(keyword)` | Satisfies 1.1 and 1.7. The current `string.Contains` LINQ translation is case-sensitive. |
| Validation | `NoteQuery.TryParse` returns errors, controller maps them to `ValidationProblem` (HTTP 400) | Keeps rules testable without HTTP. |
| Date range end | Inclusive; an end given as a date covers the whole day | Matches "inclusive range" in 1.4. |
| Filter state in UI | URL query string via `useSearchParams` | Satisfies 4.x and survives reload. |
| Components | Convert list view to a function component with hooks | Needed for debounce, abort, and URL state. The form keeps its structure but gains new inputs. |
| UI library | reactstrap `Card`, `Modal`, `Pagination`, `Toast`, `Badge`, `Spinner` | Already installed. `Modal` provides focus trapping (9.4). |
| Tag input | Custom small component with datalist suggestions | No new dependency. |

## Architecture

```mermaid
flowchart LR
  subgraph ClientApp
    NL[NoteList] --> FP[FilterPanel]
    NL --> NC[NoteCard]
    NL --> PG[Pagination]
    NL --> DM[DeleteModal]
    NF[NoteForm] --> TI[TagInput]
    NL --> US[filterState.js]
    NL --> API[noteApi.js]
    NF --> API
    TP[ToastProvider] --- NL
    TP --- NF
  end
  API -->|GET /note, /note/tags, POST, PUT, DELETE| NCtl[NoteController]
  subgraph Backend
    NCtl --> NQ[NoteQuery.TryParse]
    NCtl --> NFB[NoteFilterBuilder]
    NFB --> Mongo[(MongoDB notes)]
  end
```

## Components and Interfaces

### Backend

**`NoteQuery`** (`Models/Request/NoteQuery.cs`), bound with `[FromQuery]`:

```csharp
public class NoteQuery
{
    public string? Keyword { get; set; }
    public List<string>? Tags { get; set; }          // ?tags=a&tags=b
    public string TagMode { get; set; } = "any";     // any | all
    public string DateField { get; set; } = "updated"; // created | updated
    public DateTimeOffset? From { get; set; }
    public DateTimeOffset? To { get; set; }
    public string SortBy { get; set; } = "updated";  // title | created | updated
    public string SortDir { get; set; } = "desc";    // asc | desc
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;

    public IReadOnlyList<string> Validate(); // empty list means valid
}
```

`Validate` returns one message per problem: unknown `TagMode`, `DateField`, `SortBy`, or `SortDir` (1.9); `From > To` (1.8); `Page < 1` (2.7); `PageSize` outside 1..100 (2.6).

**`NoteFilterBuilder`** (`Services/NoteFilterBuilder.cs`), static:

```csharp
static FilterDefinition<Note> BuildFilter(NoteQuery q);
static SortDefinition<Note> BuildSort(NoteQuery q);
```

- Keyword: `Or(Regex(Title), Regex(Description))` with `new BsonRegularExpression(Regex.Escape(keyword), "i")`.
- Tags with mode `any`: `AnyIn(x => x.Tags, tags)`. Mode `all`: `All(x => x.Tags, tags)`.
- Date range: `Gte(field, From)` and `Lte(field, To)`; if `To` has no time component, it is moved to the end of that day.
- All parts are combined with `And`; with no parts the filter is `Empty` (1.6).
- Sort adds `_id` as a tiebreaker so paging is stable.

**`NoteController`** changes:

- `GET /note` returns `ActionResult<PagedResult<Note>>`. It validates the query, counts with `CountDocumentsAsync(filter)`, then runs `Find(filter).Sort(sort).Skip((Page-1)*PageSize).Limit(PageSize)`.
- `GET /note/tags` returns `IEnumerable<string>` from `Distinct` on `Tags`, sorted ascending.
- `GetAsyncById`, `POST`, `PUT`, `DELETE` keep their current behavior. The existing `Task<Note?>` code that throws on a missing id is not changed here.

```csharp
public record PagedResult<T>(IReadOnlyList<T> Items, long Total, int Page, int PageSize);
```

### Frontend

All new files are under `ClientApp/src`.

| File | Responsibility |
|---|---|
| `components/NoteList.js` (replaces `FetchData.js`; route `/note-list` unchanged) | Reads filters from URL, fetches, renders panel, cards, pagination, states |
| `components/FilterPanel.js` | Inputs for Keyword (300 ms debounce), tags, tag mode, date field and range, sort, page size, clear, active count |
| `components/NoteCard.js` | Card with excerpt, tag badges (clickable), dates, edit and delete |
| `components/DeleteModal.js` | reactstrap `Modal` confirmation |
| `components/TagInput.js` | Free-text tags, Enter to add, remove button, datalist suggestions |
| `components/Toasts.js` | `ToastProvider` and `useToast()`, container with `aria-live="polite"` |
| `components/NoteForm.js` | Updated: `TagInput`, inline validation, submit lock, load and error states, toast on success |
| `lib/filterState.js` | `defaultFilters`, `parseFilters(searchParams)`, `serializeFilters(filters)`, `countActive(filters)` |
| `lib/highlight.js` | `splitHighlight(text, keyword)` returns `[{text, match}]` |
| `lib/tags.js` | `addTag(tags, tag)` trims and ignores empty or duplicate |
| `lib/noteApi.js` | `listNotes(filters, signal)`, `getNote`, `saveNote`, `deleteNote`, `listTags` |

`App.js` wraps the layout in `ToastProvider`. `AppRoutes.js` imports `NoteList`.

Stale responses (3.7): each fetch uses an `AbortController`. The previous request is aborted when a new one starts, and aborted results are ignored.

### Filter state

```js
{ keyword: '', tags: [], tagMode: 'any', dateField: 'updated',
  from: '', to: '', sortBy: 'updated', sortDir: 'desc', page: 1, pageSize: 10 }
```

`serializeFilters` omits values equal to defaults. `parseFilters` falls back to the default for any invalid value (4.3). `countActive` counts keyword, tags, from, to, and non-default sort or page size (3.5).

## Data Models

`Note` is unchanged. A single-field index is suggested on `UpdateDateTimeOffset` for the default sort; index creation is optional and not part of the requirements.

Query string example:
`GET /note?keyword=trip&tags=Life&tags=Career&tagMode=all&dateField=created&from=2026-01-01&to=2026-03-31&sortBy=title&sortDir=asc&page=2&pageSize=20`

Response:

```json
{ "items": [ { "id": "...", "title": "...", "description": "...", "tags": ["Life"],
               "createDateTimeOffset": "...", "updateDateTimeOffset": "..." } ],
  "total": 42, "page": 2, "pageSize": 20 }
```

## Error Handling

| Situation | Behavior |
|---|---|
| Invalid query parameter (1.8, 1.9, 2.6, 2.7) | HTTP 400 `ValidationProblem` listing each message |
| Page beyond last (2.8) | HTTP 200, empty `items`, correct `total` |
| List fetch fails (6.5) | Error alert with Retry button |
| Create, update, delete fails (7.5) | Error toast, user stays on current view |
| Edit fetch fails (8.7) | Error alert with link to `/note-list` |
| Invalid URL filter value (4.3) | Replaced with default silently |

## Testing Strategy

Property-based testing applies to the query validation, filter, sort, and paging logic and to the pure frontend helpers. UI rendering and interaction criteria use example-based component tests. Layout (9.1) and keyboard operation (9.3) are checked manually.

- **Backend**: xUnit plus FsCheck (new `NoteApp.Tests` project). Filter, sort, paging, and tags properties run against a real MongoDB using Testcontainers, comparing against an in-memory LINQ reference model. Each property runs at least 100 iterations.
- **Frontend**: Jest (via `react-scripts test`) plus fast-check for pure modules, and React Testing Library for components, with `fetch` mocked. Each property runs at least 100 runs.
- **Example tests** cover 2.2, 2.5, 3.2 to 3.4, 3.6, 3.7, 5.x, 6.2 to 6.6, 7.x, 8.1, 8.2, 8.4, 8.6, 8.7, 9.2, 9.4, 9.5.

Property tests are tagged `Feature: ui-remake-and-search-filter, Property N: <text>`.

## Correctness Properties

*A property is a characteristic that should hold for all valid inputs. It links the requirements to machine-checkable guarantees.*

### Property 1: Combined filter matches the reference model

*For any* set of notes and any combination of keyword, tags, tag mode, date field and range, the notes returned (ignoring paging) are exactly the notes that satisfy every supplied filter under an in-memory reference predicate. This includes keywords made of regular expression metacharacters, which match as literal text, and empty filters, which match all notes.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7**

### Property 2: Inverted date range is rejected

*For any* query where `From` is later than `To`, `Validate` reports an error. *For any* query where `From` is not later than `To` and other fields are valid, it reports none.

**Validates: Requirements 1.8**

### Property 3: Unrecognized enum values are rejected

*For any* string outside the allowed set for `TagMode`, `DateField`, `SortBy`, or `SortDir`, `Validate` reports an error naming that parameter. *For any* allowed value it does not.

**Validates: Requirements 1.9**

### Property 4: Results are ordered by the requested sort

*For any* set of notes and any sort field and direction, the returned items are in non-decreasing (ascending) or non-increasing (descending) order of that field.

**Validates: Requirements 2.1**

### Property 5: Pages partition the result and total is stable

*For any* set of notes, filters, and page size, concatenating all pages in order yields the full sorted filtered list with no duplicates. Every page reports the same `total`, equal to the number of matching notes, and a page number beyond the last returns no items.

**Validates: Requirements 2.3, 2.4, 2.8**

### Property 6: Paging bounds validation

*For any* page size, `Validate` reports an error exactly when the size is below 1 or above 100. *For any* page number, it reports an error exactly when the number is below 1.

**Validates: Requirements 2.6, 2.7**

### Property 7: Filter state URL round trip

*For any* valid filter state, `parseFilters(serializeFilters(state))` equals the state.

**Validates: Requirements 4.1, 4.2**

### Property 8: Invalid URL parameters fall back to defaults

*For any* query string containing arbitrary keys and values, `parseFilters` returns a valid filter state, and each field with an invalid value equals its default.

**Validates: Requirements 4.3**

### Property 9: Active filter count

*For any* filter state, `countActive` equals the number of keyword, tags, from, to, sort, and page size fields that differ from their defaults, and equals 0 for the default state.

**Validates: Requirements 3.5**

### Property 10: Highlight segmentation preserves text

*For any* text and keyword, concatenating the segments returned by `splitHighlight` equals the original text, and every segment marked as a match equals the keyword ignoring letter case.

**Validates: Requirements 6.7**

### Property 11: Distinct tags endpoint

*For any* set of notes, the tags endpoint returns exactly the set of tags used by at least one note, with no duplicates.

**Validates: Requirements 8.3**

### Property 12: Adding tags never creates duplicates

*For any* tag list and tag, `addTag` returns a list with no duplicates that contains the tag. Applying `addTag` again with the same tag leaves the list unchanged.

**Validates: Requirements 8.5**
