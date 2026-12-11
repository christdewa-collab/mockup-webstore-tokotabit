# Storefront editorial refresh

## Shop header identity
- [x] Remove non-buyer Buka toko CTA and connect shop header to mandatory uploaded-image or typed-text identity.
- [x] Verify saving both identity modes, mandatory validation, and desktop/mobile header display.

## Buyer account and Seller Center corrections
- [x] Require a buyer account at checkout, separate email/phone login from signup, and preserve the return destination and cart.
- [x] Align buyer status filters with the supplied reference.
- [x] Add requested Seller Center navigation and usable chat, decoration, storefront collection, report, and domain views; keep Customers marked soon.
- [x] Add validated mass product upload with a template, photos, row preview, and shop-scoped import.
- [x] Make pre-live Seller Center access explicit after invitation acceptance so sellers can upload their first product.
- [x] Verify account-to-checkout, mass upload, and pre-live seller flows with tests and desktop/mobile checks.

## Buyer storefront correction
- [x] Replace seller onboarding CTA with buyer account access and separate portal navigation from buyer pages.
- [x] Add buyer-scoped order status tabs, refund/cancellation visibility, and useful empty states.
- [x] Recheck storefront search/categories, account return path, checkout identity, and buyer order actions.
- [x] Run regression tests and real prototype buyer flows on desktop/mobile; report live-login limitation.

- [x] Apply Bold Edition to buyer homepage, product detail, and cart; remove free-shipping claims.
- [x] Build themed Seller Center with catalog, orders, profile, business, and finance views using sample data.
- [x] Build themed Webmaster with store review, verification, withdrawals, accounts, disputes, and activity views using sample data.
- [x] Build themed onboarding with a working multi-step form.
- [x] Verify navigation, sample workflows, and mobile/desktop layouts for all segments.

- [x] Identify the original Tabyte logo and blue.
- [x] Use the supplied logo as the authoritative color reference and preserve its original appearance.
- [x] Apply the selected clean blue style and typography across storefront, product, and cart pages.
- [x] Replace emoji product tiles with generated product imagery.
- [x] Verify desktop/mobile presentation and product-to-cart flow.

- [x] Apply selected Blue Masthead layout with Coral Cover photographic categories and Roboto typography.
- [x] Verify the refreshed desktop/mobile storefront and existing product-to-cart flow.
- [x] Rebuild the homepage as concept 2 (full-width blue photo cover, category row, asymmetrical featured section) in Tabyte blue.
- [x] Verify the concept 2 storefront on desktop/mobile and the product-to-cart flow.
## Workflow Tabyte logic
- [x] Onboarding/verifikasi, withdrawal, rekening, order online/pickup/pre-order, refund & sengketa follow uploaded workflow
- [x] Registrasi buyer frontend: explicit account simulation, returning to checkout with cart intact; guest checkout removed.
- [ ] Real buyer authentication, unique identities, OTP delivery and persistence — needs Cloud/integrations from the main project; unavailable in this draft.

## Workflow audit — uploaded eight-flow reference
- [x] Repair connected admin invitation → seller setup → document review → automatic go-live; enforce storefront gating.
- [x] Align withdrawal/account checks and financial isolation per shop.
- [x] Align live catalog, stock reservations, checkout/cart, pickup, pre-order and deadline transitions.
- [x] Align return evidence, response deadline, tracking and refund accounting.
- [x] Verify all eight flows with rule tests and browser checks; name live-service blockers explicitly.

- [ ] Live Midtrans payment expiry/instructions/split, courier rates/webhooks, notification delivery and DNS validation — no service implementations or credentials exist in this prototype; main-project integration required.

## Pre-repository double-check
- [x] Recheck all eight workflows and sibling screens against the supplied document and final operational agreements.
- [x] Fix any reproduced status skips, duplicate financial actions, and settled-record edits; preserve sample data.
- [x] Run regression tests and desktop/mobile browser flows; distinguish prototype readiness from production gaps.

- [ ] Full workflow completion beyond the current prototype: full live account lifecycle, bulk shipping/labels, complete PO countdown, and two-party dispute evidence — absent flows/integrations, not certified as complete by this audit.

## Approved consolidated update
- [x] Buyer account/profile/address book and order details/statuses; remove buyer wallet and new pickup.
- [x] Storefront pagination (26) and connected decoration settings.
- [x] Seller product galleries (3 photos), PO (3–14), order privacy/chat, verified business archive and hours.
- [x] Webmaster withdrawal bank/company/timestamps and seller account statement exports.
- [x] Multiwarehouse split confirmed and implemented; prefer one complete origin, otherwise separate parcels/couriers.
- [x] Reports use all paid invoices; gross original goods, net after goods refund/platform fee, original qty and refund cases shown separately.
- [x] Verify prototype workflows and responsive views; real Midtrans/EverPro/auth remain main-project work.
- [x] Apply confirmed report basis: all paid invoices including processing/shipping; retain separate refunds and status breakdown.
- [x] Implement confirmed multiwarehouse split: separate shipment origins, weights, fees and tracking; one checkout invoice with warehouse-specific stock reservations/restoration.

- [x] Seller "Ajukan Buka Nomor HP" with shipping reason → Webmaster approve/reject; number visible only while the order is active.
- [x] Product form stock: single field for one active warehouse, per-warehouse allocation with total for several; catalog shows active-warehouse total; Gudang menu for stock opname.

## Shop vouchers and fee basis
- [x] Fee 5% from harga jual minus seller voucher, excluding ongkir; seller ongkir voucher deducted from payout; refunds capped at goods paid.
- [x] Seller Center Voucher: percent (with max), nominal, ongkir (with max), minimal belanja, all/products/categories/etalase, period, quota, single-use unique code, one per buyer, active toggle.
- [x] Checkout voucher list and code entry; seller order detail, buyer order detail and reports show voucher and fee basis.

## Approved buyer and dual-account prototype update
- [x] Signup: full name, WA, email, password; no address; required simulated WA verification and return to checkout with cart intact.
- [x] Pickup checkout without courier/ongkir; paid → processing → ready → code-validated completion; 7-day expiry cancels/restores stock/refunds once.
- [x] Digital invoice and pickup receipt in buyer account; download/print and explicit disconnected WA/email and tax issuance.
- [x] Webmaster-only dual-account configuration/approval; seller request only; approved product A/B assignment and one-payment entity invoice snapshots.
- [x] Rule tests and end-to-end buyer/seller/Webmaster verification.
- [ ] Live authentication, WA/email delivery, payment split and official tax issuance — external services not connected; this release remains the agreed prototype.

## Editable storefront and seller additions
- [x] Editable photographic categories, editorial cards and storefront section copy.
- [x] Seller Flash Sale prices and scheduling, connected to catalog and checkout.
- [x] Guarded completed-order reviews and product ratings/list.
- [x] Cascading warehouse region selection and validated latitude/longitude.
- [x] Shop-scoped seller notification bell and unread state.
- [x] Separate courier funds from entity payouts and tax drafts; verify tests and buyer/seller flows.

## Flash Sale periods and Customers access
- [x] Flash Sale: clearable promo price, product dropdown, several non-overlapping periods; storefront follows the active period.
- [x] Customers menu hidden in Seller Center unless Webmaster opens it per shop; opened menu lists paid customers with masked numbers.
