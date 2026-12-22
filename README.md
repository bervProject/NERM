# Note App

Stack:

.NET + React.js + MongoDB

## Recommended IDE(s)

* Visual Studio
* Rider
* Visual Studio Code

## Run Command (CLI) - Development Mode

```bash
dotnet run --project .\NoteApp\ --launch-profile NoteApp
```

## API

### `GET /note`

Searches, filters, sorts, and pages notes. All parameters are optional.

| Parameter | Values | Default | Description |
|---|---|---|---|
| `keyword` | text | none | Case-insensitive match against title or description. Matched as literal text (regex characters are escaped). |
| `tags` | text, repeatable (`tags=a&tags=b`) | none | Filter by tags. |
| `tagMode` | `any`, `all` | `any` | `any`: note has at least one of the tags. `all`: note has every tag. |
| `dateField` | `created`, `updated` | `updated` | Date that `from` and `to` apply to. |
| `from` | date or date-time | none | Inclusive range start. |
| `to` | date or date-time | none | Inclusive range end. A date without a time covers the whole day. |
| `sortBy` | `title`, `created`, `updated` | `updated` | Sort field. |
| `sortDir` | `asc`, `desc` | `desc` | Sort direction. |
| `page` | integer >= 1 | `1` | Page number. |
| `pageSize` | integer 1 to 100 | `10` | Notes per page. |

Filters combine with AND. With no filters, all notes are returned.

Example:

```text
GET /note?keyword=trip&tags=Life&tags=Career&tagMode=all&dateField=created&from=2026-01-01&to=2026-03-31&sortBy=title&sortDir=asc&page=2&pageSize=20
```

Response (`200 OK`):

```json
{
  "items": [
    {
      "id": "00000000-0000-0000-0000-000000000000",
      "title": "...",
      "description": "...",
      "tags": ["Life"],
      "createDateTimeOffset": "...",
      "updateDateTimeOffset": "..."
    }
  ],
  "total": 42,
  "page": 2,
  "pageSize": 20
}
```

`total` is the number of notes matching the filters, regardless of paging. A page past the last returns an empty `items` array with the correct `total`.

Invalid parameters (unknown `tagMode`, `dateField`, `sortBy`, or `sortDir`; `from` later than `to`; `page` below 1; `pageSize` outside 1 to 100) return `400 Bad Request` with a validation problem listing each error.

> Breaking change: `GET /note` previously returned a plain array of notes. It now returns the object above.

### `GET /note/tags`

Returns the distinct tags used by at least one note, sorted ascending, with no duplicates.

```json
["Career", "Life", "Work"]
```

## Deployment Pipelines

### General

```mermaid
graph LR;
 a[Github] --> b[Azure DevOps];
 b --> c[AWS Elastic Beanstalk];
```

### Azure DevOps

```mermaid
graph TD;
 1[dotnet restore] --> a;
 a["dotnet publish (zip)"] --> b[Upload Artifact];
 b --> c[Beanstalk Task - Upload zip];
```

## License

MIT

```markdown
The MIT License (MIT)

Copyright © 2022 Bervianto Leo Pratama

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the “Software”), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```