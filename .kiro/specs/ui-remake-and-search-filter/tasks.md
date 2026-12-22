# Implementation Plan: UI Remake and Search Filter

## Overview

Implementation is in C# (ASP.NET Core 8, MongoDB.Driver) for the API and JavaScript (React 18, reactstrap) for the client. Backend query logic is built first, then pure frontend helpers, then components. Test tasks marked optional (`*`) can be skipped for a faster first version.

## Tasks

- [x] 1. Set up test infrastructure
  - [x] 1.1 Create the `NoteApp.Tests` xUnit project with FsCheck and Testcontainers.MongoDb, reference `NoteApp`, and add it to `NERM.sln`
    - _Requirements: 1.1, 2.1_
  - [x] 1.2 Add `fast-check`, `@testing-library/react`, `@testing-library/jest-dom`, and `@testing-library/user-event` as dev dependencies in `ClientApp/package.json`
    - _Requirements: 4.1, 6.7, 8.5_

- [x] 2. Implement the API query model and validation
  - [x] 2.1 Add `NoteQuery` (with `Validate`) in `Models/Request/NoteQuery.cs` and `PagedResult<T>` in `Models/Response/PagedResult.cs`
    - Defaults: tag mode `any`, date field `updated`, sort `updated` descending, page 1, page size 10
    - _Requirements: 1.8, 1.9, 2.2, 2.5, 2.6, 2.7_
  - [x] 2.2 Write property test for inverted date range rejection
    - **Property 2: Inverted date range is rejected**
    - **Validates: Requirements 1.8**
  - [x] 2.3 Write property test for unrecognized enum values
    - **Property 3: Unrecognized enum values are rejected**
    - **Validates: Requirements 1.9**
  - [x] 2.4 Write property test for paging bounds validation
    - **Property 6: Paging bounds validation**
    - **Validates: Requirements 2.6, 2.7**

- [x] 3. Implement filtering, sorting, paging, and tags in the API
  - [x] 3.1 Add `NoteFilterBuilder` in `Services/NoteFilterBuilder.cs` with `BuildFilter` (escaped case-insensitive keyword regex, tag any/all, inclusive date range, `And` combination) and `BuildSort` (with `_id` tiebreaker)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.1_
  - [x] 3.2 Update `NoteController`: `GET /note` validates `NoteQuery` (HTTP 400 on errors), counts, sorts, skips, limits, and returns `PagedResult<Note>`; add `GET /note/tags` returning sorted distinct tags
    - _Requirements: 1.8, 1.9, 2.3, 2.4, 2.6, 2.7, 2.8, 8.3_
  - [x] 3.3 Write property test for combined filter equivalence against an in-memory reference model on MongoDB
    - **Property 1: Combined filter matches the reference model**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7**
  - [x] 3.4 Write property test for sort ordering
    - **Property 4: Results are ordered by the requested sort**
    - **Validates: Requirements 2.1**
  - [x] 3.5 Write property test for page partitioning and stable total
    - **Property 5: Pages partition the result and total is stable**
    - **Validates: Requirements 2.3, 2.4, 2.8**
  - [x] 3.6 Write property test for the distinct tags endpoint
    - **Property 11: Distinct tags endpoint**
    - **Validates: Requirements 8.3**

- [x] 4. Checkpoint: backend complete
  - Run `dotnet build` and `dotnet test`. Ask the user if questions arise.

- [x] 5. Implement frontend helper modules and API client
  - [x] 5.1 Create `lib/filterState.js` with `defaultFilters`, `parseFilters`, `serializeFilters`, and `countActive`
    - _Requirements: 3.5, 4.1, 4.2, 4.3_
  - [x] 5.2 Write property test for the URL round trip
    - **Property 7: Filter state URL round trip**
    - **Validates: Requirements 4.1, 4.2**
  - [x] 5.3 Write property test for invalid URL parameter fallback
    - **Property 8: Invalid URL parameters fall back to defaults**
    - **Validates: Requirements 4.3**
  - [x] 5.4 Write property test for active filter count
    - **Property 9: Active filter count**
    - **Validates: Requirements 3.5**
  - [x] 5.5 Create `lib/highlight.js` with `splitHighlight(text, keyword)` that escapes the keyword and matches case-insensitively
    - _Requirements: 6.7_
  - [x] 5.6 Write property test for highlight segmentation
    - **Property 10: Highlight segmentation preserves text**
    - **Validates: Requirements 6.7**
  - [x] 5.7 Create `lib/tags.js` with `addTag` that trims, drops empty values, and ignores duplicates
    - _Requirements: 8.1, 8.5_
  - [x] 5.8 Write property test for duplicate-free tag adding
    - **Property 12: Adding tags never creates duplicates**
    - **Validates: Requirements 8.5**
  - [x] 5.9 Create `lib/noteApi.js` (`listNotes` with `AbortSignal`, `getNote`, `saveNote`, `deleteNote`, `listTags`) that throws on non-2xx responses
    - _Requirements: 3.7, 6.5, 7.5, 8.3_

- [x] 6. Build shared UI components
  - [x] 6.1 Create `components/Toasts.js` with `ToastProvider` and `useToast()`; wrap the app in `ToastProvider` in `App.js`; container uses `aria-live="polite"`
    - _Requirements: 7.2, 7.4, 7.5, 9.5_
  - [x] 6.2 Create `components/TagInput.js` with Enter-to-add, remove buttons, duplicate handling via `addTag`, and datalist suggestions
    - _Requirements: 8.1, 8.2, 8.5, 9.2_
  - [x] 6.3 Create `components/DeleteModal.js` using reactstrap `Modal`, showing the note title with confirm and cancel
    - _Requirements: 7.1, 7.2, 7.3, 9.4_
  - [x] 6.4 Write component tests for toasts live region, tag add/remove/suggest, and delete modal confirm/cancel
    - _Requirements: 7.1, 7.3, 8.1, 8.2, 9.4, 9.5_

- [x] 7. Build the redesigned note list
  - [x] 7.1 Create `components/FilterPanel.js` with keyword (300 ms debounce), tags, tag mode, date field and range, sort, page size, clear control, and active-filter badge
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 9.2_
  - [x] 7.2 Create `components/NoteCard.js` with excerpt, highlighted keyword, clickable tag badges, dates, edit link, and delete button
    - _Requirements: 6.1, 6.6, 6.7_
  - [x] 7.3 Create `components/NoteList.js` and point the `/note-list` route at it: read filters from the URL, fetch with `AbortController`, render loading, empty, and error states, total count, pagination, and delete flow with toast
    - _Requirements: 3.3, 3.6, 3.7, 4.1, 4.2, 5.1, 5.2, 5.3, 5.4, 6.2, 6.3, 6.4, 6.5, 7.1, 7.2, 7.3, 7.5_
  - [x] 7.4 Write component tests for debounce, page reset, clear, stale response discarding, pagination states, empty/error/loading states, tag-click filtering, and delete flow
    - _Requirements: 3.2, 3.3, 3.4, 3.7, 5.1, 5.3, 5.4, 6.2, 6.3, 6.4, 6.5, 6.6, 7.2_

- [x] 8. Rebuild the note form
  - [x] 8.1 Update `components/NoteForm.js`: use `TagInput`, associate labels with inputs, show inline validation, lock submit while in progress, show loading and error states when editing, and navigate with a success toast
    - _Requirements: 7.4, 7.5, 7.6, 8.1, 8.2, 8.4, 8.6, 8.7, 9.2_
  - [x] 8.2 Write component tests for inline validation, submit lock, load state, and load failure
    - _Requirements: 7.6, 8.4, 8.6, 8.7_

- [x] 9. Finish integration
  - [x] 9.1 Delete `components/FetchData.js`, update `NavMenu.js` and `Home.js` text if they reference the old view, and check layout at 360 px width
    - _Requirements: 9.1, 9.3_
  - [x] 9.2 Update `README.md` with the new `GET /note` parameters, response shape, and `GET /note/tags`
    - _Requirements: 1.1, 2.3, 2.4, 8.3_

- [x] 10. Final checkpoint
  - Run `dotnet test` and `npm test` in `ClientApp`. Ask the user if questions arise.

## Task Dependency Graph

```json
{
"waves": [
  { "id": 0, "tasks": ["1.1", "1.2", "2.1", "5.1", "5.5", "5.7"] },
  { "id": 1, "tasks": ["2.2", "2.3", "2.4", "3.1", "5.2", "5.3", "5.4", "5.6", "5.8", "5.9", "6.1", "6.2", "6.3", "7.1", "7.2"] },
  { "id": 2, "tasks": ["3.2", "6.4", "8.1"] },
  { "id": 3, "tasks": ["3.3", "3.4", "3.5", "3.6", "7.3", "8.2"] },
  { "id": 4, "tasks": ["4", "7.4", "9.1", "9.2"] },
  { "id": 5, "tasks": ["10"] }
]
}
```
