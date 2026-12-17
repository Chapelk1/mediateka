# Spec: Filter the media list by type

Status: in progress (see `ROADMAP.md`).

## Goal

A user can see only the items of one type in their media list (only books, only movies, only series or only games), so they do not scroll past the other types. The list without the filter stays as it is.

## Behavior

Done when:

### Without the filter

- `GET /media` without `type` returns all of the user's items, exactly as today.

### Filter by type

- `GET /media?type=<type>` returns only the user's items of that type.
- The accepted values are the item types from `PRD.md`: `book`, `movie`, `series`, `game`.
- One request filters by one type.

### With other list options

- The type filter and the status filter apply together: the list holds only the items that match both.
- The sort orders the filtered items, by the same rules as today.
- Pagination works as today: the same page size limits and default, the same `page`, `perPage`, `totalItems` and `totalPages`.
- `totalItems` and `totalPages` count only the filtered items.
- A page past the last one is an empty list, not an error.
- The response shape is unchanged.

### Invalid input

Each case below answers 400 with `type` as the key in `errors`:

- An unknown type, for example `type=comic`.
- A known type in a different case, for example `type=Book`.
- An empty value: `type=`.
- A repeated parameter, for example `type=book&type=game`.

The server never ignores an invalid `type` and never answers with the unfiltered list for it.

### Docs

- `docs/openapi.yaml` describes the `type` option of `GET /media`: its values, how it combines with the status filter and the sort, and the 400 for an invalid value.

## Edge cases

- **No items of the type**: the user has items, but none of that type. The answer is an empty first page with `totalItems: 0`, not a 404.
- **Empty list**: a user with no items gets an empty first page, as today.
- **Filters that match nothing together**: for example `type=game&status=completed` when the user has no completed games. The answer is an empty first page with `totalItems: 0`.
- **Type changed**: after an update changes an item's type, the item appears under its new type and no longer under the old one.
- **Ownership**: the filtered list contains only the user's own items, as today.

## Out of scope

- Several types in one request.
- Excluding a type (for example, everything except games).
- Counts per type or per status in the response.
- Filters by rating, title or date.
- Any change to the status filter, to the sort or to the default list order.

## Open questions

- **Unknown or misspelled parameter name**: today a query parameter the list does not know (for example `Type=book` or `typ=book`) is ignored, and the answer is the unfiltered list. Should it stay that way, or answer 400?
- **PRD.md**: should the type filter and its rules go into the Features list and the List section, as the sort by rating did?
