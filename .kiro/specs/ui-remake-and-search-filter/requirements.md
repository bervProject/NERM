# Requirements Document

## Introduction

This feature covers two GitHub issues for NERM: #31 "Remake UI + More interactive" and #57 "Add Complex/Search Filter". It redesigns the React note management UI to be more interactive, and extends the Note API and UI with combined search, tag, date range, sort, and pagination filters. The filter state is reflected in the page URL.

## Glossary

- **Note_API**: The ASP.NET Core `NoteController` exposing `GET /note`, `GET /note/{id}`, `POST /note`, `PUT /note/{id}` and `DELETE /note/{id}`, backed by MongoDB.
- **Note_UI**: The React client application in `NoteApp/ClientApp`.
- **Note**: A stored document with Id, Title, Description, Tags, CreateDateTimeOffset and UpdateDateTimeOffset.
- **Filter_Panel**: The Note_UI component that collects keyword, tags, date range, sort and page size inputs.
- **Note_List**: The Note_UI view that displays notes matching the active filters.
- **Keyword**: A free-text string matched case-insensitively against Note Title and Description.
- **Tag_Match_Mode**: Either "any" (Note has at least one selected tag) or "all" (Note has every selected tag).
- **Date_Range**: An optional inclusive start and end date applied to a chosen date field (created or updated).
- **Sort_Option**: A sort field (title, created, updated) and direction (ascending, descending).
- **Page**: A subset of matching notes defined by a page number (1-based) and page size.
- **Toast**: A transient, non-blocking message shown in Note_UI.

## Requirements

### Requirement 1: Combined filtering in the API

**User Story:** As a user, I want to combine keyword, tag, and date filters, so that I can find specific notes quickly.

#### Acceptance Criteria

1. WHEN a GET request to Note_API includes a Keyword, THE Note_API SHALL return only notes whose Title or Description contains the Keyword, ignoring letter case.
2. WHEN a GET request to Note_API includes one or more tags and Tag_Match_Mode "any", THE Note_API SHALL return only notes that have at least one of the tags.
3. WHEN a GET request to Note_API includes one or more tags and Tag_Match_Mode "all", THE Note_API SHALL return only notes that have every one of the tags.
4. WHEN a GET request to Note_API includes a Date_Range, THE Note_API SHALL return only notes whose chosen date field falls within the inclusive range.
5. WHEN a GET request to Note_API includes more than one filter, THE Note_API SHALL return only notes that satisfy every supplied filter.
6. WHEN a GET request to Note_API includes no filters, THE Note_API SHALL return all notes.
7. IF the Keyword contains regular expression metacharacters, THEN THE Note_API SHALL treat them as literal text.
8. IF a Date_Range start is later than its end, THEN THE Note_API SHALL respond with HTTP 400 and a message describing the invalid range.
9. IF a Tag_Match_Mode, date field, or Sort_Option value is not recognized, THEN THE Note_API SHALL respond with HTTP 400 and a message naming the invalid parameter.

### Requirement 2: Sorting and pagination in the API

**User Story:** As a user, I want sorted and paged results, so that large note collections stay usable.

#### Acceptance Criteria

1. WHEN a GET request to Note_API includes a Sort_Option, THE Note_API SHALL return notes ordered by that field and direction.
2. WHEN a GET request to Note_API includes no Sort_Option, THE Note_API SHALL order notes by updated date descending.
3. WHEN a GET request to Note_API includes a page number and page size, THE Note_API SHALL return only the notes belonging to that Page.
4. THE Note_API SHALL return the total count of notes matching the filters together with the notes of the requested Page.
5. WHEN a GET request to Note_API omits the page size, THE Note_API SHALL use a default page size of 10.
6. IF the requested page size is greater than 100 or less than 1, THEN THE Note_API SHALL respond with HTTP 400 and a message describing the allowed range.
7. IF the requested page number is less than 1, THEN THE Note_API SHALL respond with HTTP 400 and a message describing the allowed range.
8. WHEN the requested page number exceeds the last Page, THE Note_API SHALL return an empty list with the correct total count.

### Requirement 3: Filter panel in the UI

**User Story:** As a user, I want a filter panel, so that I can set search criteria and see results update.

#### Acceptance Criteria

1. THE Filter_Panel SHALL provide inputs for Keyword, tags, Tag_Match_Mode, Date_Range with date field selection, Sort_Option, and page size.
2. WHEN the user stops typing in the Keyword input for 300 milliseconds, THE Note_UI SHALL request notes using the current filters.
3. WHEN the user changes any other filter input, THE Note_UI SHALL request notes using the current filters and reset the page number to 1.
4. WHEN the user activates the clear control, THE Filter_Panel SHALL reset every input to its default and THE Note_UI SHALL reload the unfiltered list.
5. WHILE one or more filters are active, THE Filter_Panel SHALL display the number of active filters.
6. THE Note_List SHALL display the total number of matching notes.
7. WHEN a newer request is issued before an earlier one completes, THE Note_UI SHALL discard the earlier response.

### Requirement 4: Shareable filter state

**User Story:** As a user, I want filters stored in the URL, so that I can reload or share a filtered view.

#### Acceptance Criteria

1. WHEN the active filters, sort, or page change, THE Note_UI SHALL update the URL query string to represent them.
2. WHEN the Note_List loads with filter parameters in the URL, THE Note_UI SHALL populate the Filter_Panel from them and request the matching notes.
3. IF a URL filter parameter has an invalid value, THEN THE Note_UI SHALL ignore that parameter and use its default.

### Requirement 5: Pagination in the UI

**User Story:** As a user, I want page controls, so that I can browse through results.

#### Acceptance Criteria

1. WHEN the matching notes exceed one Page, THE Note_List SHALL display pagination controls.
2. WHEN the user selects a page control, THE Note_UI SHALL request that Page and keep the current filters.
3. WHILE the first Page is displayed, THE Note_List SHALL disable the previous-page control.
4. WHILE the last Page is displayed, THE Note_List SHALL disable the next-page control.

### Requirement 6: Redesigned note list

**User Story:** As a user, I want a clearer, more interactive note list, so that browsing and managing notes is pleasant.

#### Acceptance Criteria

1. THE Note_List SHALL display each note as a card showing title, description excerpt, tags, and created and updated dates.
2. WHILE notes are loading, THE Note_List SHALL display a loading indicator.
3. WHEN no notes match the active filters, THE Note_List SHALL display an empty-state message that offers to clear the filters.
4. WHEN no notes exist, THE Note_List SHALL display an empty-state message with a link to create a note.
5. IF a request for notes fails, THEN THE Note_List SHALL display an error message with a retry control.
6. WHEN the user selects a tag on a card, THE Note_UI SHALL add that tag to the active tag filter.
7. WHEN the keyword matches text in a card, THE Note_List SHALL highlight the matched text.

### Requirement 7: Interactive note actions

**User Story:** As a user, I want clear feedback when I create, edit, or delete notes, so that I know what happened.

#### Acceptance Criteria

1. WHEN the user selects delete on a note, THE Note_UI SHALL open a confirmation dialog naming the note title instead of using the browser confirm prompt.
2. WHEN the user confirms deletion, THE Note_UI SHALL delete the note, close the dialog, refresh the list, and show a success Toast.
3. WHEN the user cancels the confirmation dialog, THE Note_UI SHALL keep the note unchanged.
4. WHEN a note is created or updated successfully, THE Note_UI SHALL navigate to the Note_List and show a success Toast.
5. IF a create, update, or delete request fails, THEN THE Note_UI SHALL show an error Toast and keep the user on the current view.
6. WHILE a form submission is in progress, THE Note_UI SHALL disable the submit control.

### Requirement 8: Redesigned note form

**User Story:** As a user, I want a better note form, so that tagging and editing is easier.

#### Acceptance Criteria

1. THE Note_UI SHALL let the user add tags by typing free text and pressing Enter, and remove tags by selecting a remove control on each tag.
2. THE Note_UI SHALL suggest existing tags while the user types in the tag input.
3. THE Note_API SHALL provide an endpoint that returns the distinct tags in use across all notes.
4. IF a required field is empty on submit, THEN THE Note_UI SHALL show an inline validation message next to that field.
5. IF the user adds a tag already present on the note, THEN THE Note_UI SHALL ignore the duplicate.
6. WHEN the user opens an existing note for editing, THE Note_UI SHALL show a loading state until the note is fetched.
7. IF fetching the note for editing fails, THEN THE Note_UI SHALL show an error message with a link back to the Note_List.

### Requirement 9: Layout and accessibility

**User Story:** As a user, I want the app to work on any device and with a keyboard, so that I can use it anywhere.

#### Acceptance Criteria

1. THE Note_UI SHALL render all views without horizontal scrolling at viewport widths from 360 pixels upward.
2. THE Note_UI SHALL associate every form input with a label.
3. THE Note_UI SHALL allow every interactive control to be operated with the keyboard.
4. WHILE a confirmation dialog is open, THE Note_UI SHALL keep keyboard focus within the dialog.
5. WHEN a Toast appears, THE Note_UI SHALL expose it to assistive technology through a live region.
