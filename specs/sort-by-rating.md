# Spec: Sort the media list by rating

Status: in progress (see `ROADMAP.md`).

## Goal

A user can see their media list ordered by rating, best first or worst first, so the items they rated highest (or lowest) come to the top. The default list order stays as it is.

## Behavior

Done when:

### Default order

- `GET /media` without the sort option returns items newest first, exactly as today.

### Sort by rating

- The client can ask `GET /media` to sort by rating.
- The client can choose the direction: highest rating first, or lowest rating first.
- When the client asks to sort by rating and gives no direction, the list is highest rating first.
- Items without a rating come after all rated items, in both directions.
- Items with the same rating are newest first, in both directions. The same holds for the group of items without a rating.
- With the same data, the order is the same on every request, so no item appears on two pages or is skipped between pages.

### With other list options

- The sort works together with the status filter: the filter picks the items, the sort orders them.
- Pagination works as today: the same page size limits and default, the same `page`, `perPage`, `totalItems` and `totalPages`. Sorting does not change `totalItems`.
- A page past the last one is an empty list, not an error.

### Invalid input

- An unknown sort field or an unknown direction answers 400, with the offending query parameter as the key in `errors`.
- The server never ignores an invalid sort value and never falls back to the default order for it.

### Docs

- `docs/openapi.yaml` describes the sort option of `GET /media`: its values, the default direction, where unrated items go, the tie order, and the 400 for an invalid value.

## Edge cases

- **No rated items**: when no item in the result has a rating (for example, with the status filter set to `planned` or `in_progress`), the list is newest first.
- **Completed without a rating**: a completed item with no rating is in the unrated group at the end.
- **Leaving completed**: an item that stops being completed loses its rating (PRD rule), so it moves to the unrated group.
- **One rating for all**: when every rated item has the same rating, the rated items are newest first, then the unrated items, newest first.
- **Empty list**: a user with no items gets an empty first page, as today.
- **Ownership**: the sorted list contains only the user's own items, as today.

## Out of scope

- Sorting by any field other than rating (title, type, status, completion date, creation date).
- Sorting by several fields at once, chosen by the client.
- Filtering by type: a separate task in `ROADMAP.md`.
- Filtering by rating (for example, only items rated 4 or 5).
- Any change to the default list order or to the status filter.

## Open questions

- **Names and values**: the query parameter names and their accepted values for the sort field and the direction. They are part of the public API.
- **Direction without sort field**: when the client sends a direction but does not ask to sort by rating, is that a 400, or is the direction ignored?
- **Explicit default order**: can the client ask for the default order (newest first) through the sort option, or does only leaving the option out give it?
- **Case of values**: is a value in a different case (for example, `Rating`) accepted, or is it a 400?
- **Repeated parameter**: when the same sort parameter appears twice in the query, is that a 400, or does one of the values win?
- **Response shape**: does the response state which sort it applied, or does it stay exactly as today?
- **PRD.md**: `PRD.md` lists the list features and says "No other features are planned". Should the sort option and its rules be added to the List section and the Features list?
