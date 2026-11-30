# 04-readme — decisions

## Time spent from commit timestamps

- **Context:** the prompt asks for time derived from git commit timestamps, first to last commit.
- **Options:** report the raw first-to-last span only; report the span plus the active working windows visible in the history.
- **Choice:** both. The raw span (29 Nov 16:39 → 30 Nov 13:22) includes a night, so on its own it overstates the work; the commit clusters show two working sessions.
- **Reason:** most conservative reading that is still accurate: the raw figure is given as asked, and the active estimate is labelled approximate.

## Error example in the README

- **Choice:** the example is a real response captured from the running backend during verification (`GET /api/products?type=Toys`), not a hand-written one.
- **Reason:** the README must not drift from actual behaviour.

## Server-side filtering wording (amended in step 05)

- **Context:** the README said server-side filtering "is what scales". With 10 products in memory that is a claim, not something the code shows.
- **Choice:** replaced with "Filtering on the server keeps the client simple and is where database filtering and pagination would go later.", keeping the existing point that the matching rules have one source of truth. The lead-in "client-side filtering would be simpler" became "would also work", so it no longer contradicts the new sentence.
- **Reason:** state what the design gives today and where it leads, without an unmeasured scalability claim.
