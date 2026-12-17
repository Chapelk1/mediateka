# Spec: Sort the media list by rating

Status: done (see `ROADMAP.md`).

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

## Decisions

Confirmed on 2026-12-17.

- **Names and values**: `sort=rating` picks the sort field; `order=desc` (highest first) or `order=asc` (lowest first) picks the direction. `order` defaults to `desc`.
- **Direction without sort field**: a 400 with `order` as the key in `errors`.
- **Explicit default order**: not available; only leaving `sort` out gives newest first. `sort` accepts only `rating`.
- **Case of values**: values are case-sensitive; `Rating` or `DESC` is a 400.
- **Repeated parameter**: a 400 with the parameter as the key in `errors`.
- **Response shape**: unchanged.
- **PRD.md**: the sort option and its rules are in the Features list and the List section.
