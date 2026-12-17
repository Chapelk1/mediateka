# mediateka: product requirements

## Product

A REST API where a person keeps a private list of books, movies, series and games they plan to consume, are consuming, or have finished. There is no frontend; clients use any HTTP client.

## Users

Each account belongs to one person who keeps their own list. Users never see each other's items. There are no roles, admins or shared lists.

## Features

- **Account**: register (logs the user in at once), log in, log out, see the current user.
- **Media items**: create, read, update, delete an item. An item has a title, a type, a status, a rating and a completion date.
- **List**: the user's items, newest first, paginated, with optional filters by status and by type and an optional sort by rating.

No other features are planned.

## Business rules

### Items

- **Type** is one of: book, movie, series, game.
- **Status** is one of: planned, in_progress, completed. A new item without a status is planned. Any status can change to any other status.
- **Title** is trimmed and must be 1–100 characters.
- **Rating** is an integer from 1 to 5. Only completed items have a rating, and it is optional for them. Sending a rating for an item that is not completed is an error.
- **Completion date** is set by the server when an item becomes completed and kept while it stays completed. Clients cannot set it.
- **Leaving completed**: when a completed item changes to another status, its rating and completion date are erased.
- **Ownership**: a user can read and change only their own items. Another user's item behaves as if it does not exist.

### List

- Page size is 1–100 items, 20 by default. A page past the last one is empty, not an error.
- **Sort by rating** is opt-in (`sort=rating`); without it the list is newest first. The direction (`order`) is `desc` (highest first) by default or `asc` (lowest first). Items without a rating come last in both directions. Items with the same rating, and the items without a rating, are newest first. The sort works with the status filter and pagination and does not change the totals.
- **Filter by type** is opt-in (`type=book`), one type per request. It applies together with the status filter: the list holds only the items that match both. The sort orders the filtered items, and the totals count only the filtered items. When nothing matches, the list is an empty first page, not an error.
- **Invalid list options**: an unknown type, sort field or direction, a value in a different case, an empty type, a repeated parameter, or a direction without a sort field is a 400. The server never ignores an invalid value.

### Accounts and sessions

- **Email** is unique and compared in lower case. A taken email is a conflict.
- **Password** must be at least 8 characters.
- **Login errors** do not reveal whether the email exists.
- **Sessions** last 7 days from login and are not extended by use. Logout ends the current session only.

### Decided, not built

- **Clear a rating**: on a completed item, setting the rating to `null` removes it.
- **No duplicates**: a user cannot have two items with the same title and the same type. The same title with a different type is allowed. The comparison ignores case ("Dune" and "dune" are duplicates). It applies to create and to update. A duplicate is a conflict.
- **Password length**: at most 72 bytes, the limit of bcrypt.

## Open questions

- **Purpose**: is the project only for learning, or will it run in production? Production would need CORS, rate limiting, a start script and `NODE_ENV` in `.env.example`.
- **Duplicate check design**: a lowercase title column with a unique index on (user, type, that column) is proposed, not confirmed.
