# Security Specification (Phase 0)

## 1. Data Invariants
1. Every document in `/posts/{postId}` MUST be owned by the authenticated, email-verified user (`authorId == request.auth.uid`), initialized with `status == 'live'`, `assignedUserId == ''`, `assignedUserName == ''`, `rating == 0`, and `createdAt == request.time`.
2. Only the post owner (`authorId == request.auth.uid`) can transition a post from `live` -> `in_progress` (assigning `assignedUserId` / `assignedUserName`) or from `in_progress` -> `completed` (setting `rating` 1..5 atomically alongside creating `/ratings/{postId}`).
3. Completed posts (`status == 'completed'`) are terminal and cannot be modified further.
4. Every document in `/applications/{applicationId}` MUST use deterministic ID `{postId}_{applicantId}`, be created by an authenticated verified user who is NOT the post owner (`applicantId == request.auth.uid && postAuthorId != request.auth.uid`) against an existing `live` post, with `status == 'pending'`. Only the `postAuthorId` may transition status from `pending` to `accepted` or `rejected`.
5. Every document in `/ratings/{ratingId}` MUST use `ratingId == postId`, be created atomically by the post owner (`fromUserId == request.auth.uid`) for the `assignedUserId` of an `in_progress` post transitioning to `completed`, with integer `stars` in `[1, 5]`. Ratings are immutable once created.
6. No PII (`email`, `phone`) is stored in `/posts`, `/applications`, `/ratings`, or `/listings`. Optional `authorPhotoUrl`, `sellerPhotoUrl`, and `referredUserPhotoUrl` fields only accept HTTPS URLs (`^https://.*`) up to 500 chars or `''`.
7. Every document in `/tenants/{tenantId}` MUST be keyed by `request.auth.uid`, owned by `ownerId == request.auth.uid`, initialized with zero profit balances (`tenantSubProfit == 0`, `userSubProfit == 0`, `totalProfit == 0`), and immutable against client balance tampering.
8. Every document in `/referrals/{referralId}` MUST be keyed by `referredUserId == request.auth.uid`, reference an existing `/tenants/{referrerId}` document where `referrerId != request.auth.uid`, and remain immutable once created.
9. While a post is `in_progress`, ONLY the assigned applicant (`assignedUserId == request.auth.uid`) may update the live tracking fields (`assignedUserLat`, `assignedUserLng`, `assignedUserUpdatedAt`) with valid latitude/longitude bounds and `assignedUserUpdatedAt == request.time`.
10. A rejected applicant (`applicantId == request.auth.uid && existing().status == 'rejected'`) may re-apply to a still-`live` post by transitioning their own application back to `pending`.
11. Every document in `/listingViewings/{viewingId}` MUST use deterministic ID `{listingId}_{buyerId}`, be created by a verified user who is NOT the seller (`buyerId == request.auth.uid && sellerId != request.auth.uid`) on a `live` listing, and allow only the seller to transition `pending` -> `confirmed`/`declined` or the buyer to re-schedule `pending`/`declined` -> `pending`.
12. Every purchase in `/itemOrders/{orderId}` MUST use `orderId == listingId`, be created atomically alongside transitioning `/listings/{listingId}` from `live` -> `sold` (either by the verified seller accepting a pending `/listingBuyRequests/{listingId}_{buyerId}` or a verified buyer), and remain immutable.
13. Every document in `/listingBuyRequests/{requestId}` MUST use deterministic ID `{listingId}_{buyerId}`, be created by a verified user who is NOT the seller (`buyerId == request.auth.uid && sellerId != request.auth.uid`) on a `live` listing, and allow only the seller to transition `pending` -> `accepted` (atomically with marking the listing `sold` and creating `/itemOrders/{listingId}`) or `declined`, or the buyer to re-apply `declined` -> `pending`.
14. Every document in `/services/{serviceId}` MUST be owned by the authenticated, email-verified user (`providerId == request.auth.uid`), initialized with `status == 'available'`, `hiredByUserId == ''`, `hiredByUserName == ''`, `rating == 0`, and `createdAt == request.time`. Only `providerId` can pause/resume/edit an `available`/`paused` service, accept a pending `/serviceHireRequests/{serviceId}_{hirerId}` atomically into `in_progress`, or share live `providerLat`/`providerLng`/`providerUpdatedAt` while `in_progress`. Only `hiredByUserId` can transition `in_progress` -> `completed` (atomically with creating `/serviceRatings/{serviceId}` and updating `/serviceHireRequests/{serviceId}_{hirerId}` to `completed`).
15. Every document in `/serviceHireRequests/{hireRequestId}` MUST use deterministic ID `{serviceId}_{hirerId}`, be created by a verified user who is NOT the service provider (`hirerId == request.auth.uid && providerId != request.auth.uid`) on an existing `available` service with `status == 'pending'`. Only the `providerId` may transition `pending` -> `accepted` (atomically transitioning `/services/{serviceId}` to `in_progress`) or `declined`; only the `hirerId` may transition `accepted` -> `completed` (atomically completing `/services/{serviceId}` and creating `/serviceRatings/{serviceId}`) or re-request `declined`/`completed` -> `pending` while `available`.
16. Every document in `/serviceRatings/{ratingId}` MUST use `ratingId == serviceId`, be created atomically by the hirer (`fromUserId == request.auth.uid == service.hiredByUserId`) for the `providerId` of an `in_progress` service transitioning to `completed`, with integer `stars` in `[1, 5]`. Service ratings are immutable once created.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Unauthenticated `create` on `/posts/post1` -> PERMISSION_DENIED
2. Applicant tries to accept their own application on `/applications/post1_uid` -> PERMISSION_DENIED
3. Post owner tries to apply to their own post -> PERMISSION_DENIED
4. Non-owner tries to mark a post `completed` -> PERMISSION_DENIED
5. Applicant tries to give themselves a 5-star rating on `/ratings/post1` -> PERMISSION_DENIED
6. Post owner tries to rate a post with `stars: 6` or `stars: 0` -> PERMISSION_DENIED
7. Post owner tries to create `/ratings/post1` without atomically completing `/posts/post1` -> PERMISSION_DENIED
8. Re-opening or modifying a `completed` post -> PERMISSION_DENIED
9. Unfiltered `list` on `/applications` by a third-party user -> PERMISSION_DENIED
10. Unfiltered `list` on `/posts` attempting to scrape non-live posts belonging to other users -> PERMISSION_DENIED
11. Shadow field injection (`isAdmin: true`) on any collection -> PERMISSION_DENIED
12. Mutating immutable `authorId`, `applicantId`, `fromUserId`, or `createdAt` -> PERMISSION_DENIED
13. Client creating or updating `/tenants/{uid}` with non-zero `totalProfit` / `tenantSubProfit` / `userSubProfit` -> PERMISSION_DENIED
14. User referring themselves in `/referrals/{uid}` (`referrerId == request.auth.uid`) -> PERMISSION_DENIED
15. Unassigned user updating `assignedUserLat` / `assignedUserLng` on another user's `in_progress` post -> PERMISSION_DENIED
16. Rejected applicant attempting to update their application directly to `accepted` -> PERMISSION_DENIED
17. Seller attempting to buy their own item listing -> PERMISSION_DENIED
18. Buyer attempting to create `/itemOrders/{listingId}` without atomically marking `/listings/{listingId}` as `sold` -> PERMISSION_DENIED
19. Buyer attempting to confirm their own `/listingViewings/{viewingId}` -> PERMISSION_DENIED
20. Buyer attempting to accept their own `/listingBuyRequests/{requestId}` -> PERMISSION_DENIED
21. Seller attempting to accept a buy request without atomically marking `/listings/{listingId}` as `sold` and creating `/itemOrders/{listingId}` -> PERMISSION_DENIED
22. Service provider attempting to hire their own offered service -> PERMISSION_DENIED
23. Hirer attempting to accept their own `/serviceHireRequests/{hireRequestId}` -> PERMISSION_DENIED
24. Non-owner attempting to pause or delete another user's `/services/{serviceId}` -> PERMISSION_DENIED
25. Client attempting to create a hire request against a `paused` or `in_progress` service -> PERMISSION_DENIED
26. Non-provider attempting to update `providerLat`/`providerLng` on another user's `in_progress` service -> PERMISSION_DENIED
27. Provider attempting to mark their own `/services/{serviceId}` `completed` or create `/serviceRatings/{serviceId}` to self-rate -> PERMISSION_DENIED
28. Hirer attempting to create `/serviceRatings/{serviceId}` without atomically completing `/services/{serviceId}` -> PERMISSION_DENIED
29. Re-opening or modifying a `completed` service -> PERMISSION_DENIED

