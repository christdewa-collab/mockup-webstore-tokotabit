<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Storefront conventions

- Keep mock catalog and cart domain data separate from image presentation maps, so theme changes do not change products, prices, or cart behavior.
- Define storefront colors, surfaces, and shadows in `src/styles.css` and use semantic classes with shared UI controls, so all buyer pages stay theme-consistent.
- Reuse uploaded brand pixels and crop generated catalog photography into individual product images; never replace supplied branding with generated imitations.
- Compose the storefront lead from a full-width photographic cover, unnumbered photographic categories, and an asymmetrical catalog-linked product section, so presentation remains separate from catalog logic.
- Keep seller and Webmaster views under separate Outlet layouts and shared portal controls, so segment navigation remains distinct from buyer pages.
- Use a root-scoped in-memory prototype provider for sample seller, review, and onboarding interactions; never persist or imply real authentication or payments in this mock prototype.
- Leave shipping and final cart totals unquoted until destination, parcel weight, and courier are available, so the presentation does not invent a shipping policy.
- Keep Tabyte workflow rules (statuses, transitions, fees, limits) as pure functions in src/lib/workflow.ts and call them from portal UI, so business logic stays testable and separate from presentation.

- Scope prototype catalog, orders, and financial mutations by immutable shop IDs, and treat legacy rows as the default shop, so switching sellers cannot mix stock or balances.
- Share seller setup forms and document attachments across invitation, seller, and admin screens; retain files only in memory and require review before business approval.
- Only schedule newly created prototype orders and returns; existing sample and settled records must not be retrospectively transitioned.
- Keep live authentication, DNS, gateway instructions and shipping rates explicitly disconnected until genuine service integrations are configured; simulated controls must never imply a real account or payment.

- Route prototype mutations through current-state guards for invitation acceptance, orders, returns, extensions and withdrawals, so rapid or conflicting actions cannot repeat financial effects or alter settled records.
- Keep independent single-shop carts in root memory when switching simulated shops, so buyer navigation never mixes or loses a shop cart.
- Keep buyer browsing/search helpers separate from catalog data, and use typed return destinations for account access, so storefront navigation cannot send customers into seller setup.
- Derive buyer order tabs from workflow status and return outcomes, filtering by active shop and current buyer before opening details, so status filters never expose another customer's orders or hide settled refunds.
- Keep checkout account ownership independent of shipping-recipient inputs and retain recipient/payment choices on new orders, so orders stay visible to their customer and both sides can read delivery details.
- Keep prototype buyer accounts and sessions scoped by shop in root memory and check the current account inside order creation as well as checkout, so anonymous or cross-shop actions cannot create orders.
- Validate single-product edits and whole CSV imports through one catalog mutation guard; parse CSV with Papa Parse and resolve uploaded filenames to in-memory photos, so malformed or partial imports cannot change catalog state.
- Treat Seller Center availability after invitation acceptance separately from public storefront readiness, so sellers can prepare catalog and bank details before go-live.
- Keep seller decoration, collections, and conversations in the root prototype state; render decoration and live collections from the same state in the storefront, so seller edits do not become disconnected previews.

- Keep account books in the shop/account-scoped prototype hook and shared commerce guards; identity and recipient edits must remain independent.
- Plan and allocate warehouse stock in pure helpers (catalog stock = active-warehouse total), reserve/restore current-state origin quantities, and group invoice payment and parcel processing by immutable IDs to prevent duplicate effects.
- Derive seller reports and bank statements in separate pure helpers; report net is not available balance and statements never invent external bank transactions.
- Snapshot bank/legal data and lifecycle times on withdrawals so later account/profile edits cannot rewrite payout history.
- Route both chat directions through the shared contact guard and buyer-phone reveals through Webmaster-approved, active-order-only requests; production needs authenticated server enforcement, not frontend masking alone.
- Keep image/text shop branding in the shared profile state and header, and validate the selected mode in profileMissing, so identity edits and onboarding requirements stay aligned.
- Payout via `orderSettlement` (fee excludes seller voucher, ongkir); vouchers redeem only in `placeOrders`, usage from orders.
- Resolve promo prices via the flash-period helpers and recheck checkout snapshots; expired prices must not persist.
- Gate optional seller menus on Webmaster-set shop flags.
- Guard reviews by owner/shop/status; aggregate verified purchases only.
- Scope notifications/read state by shop to isolate activity.
- Use region lookups plus coordinate validation; neither is a courier integration.
- Keep buyer charges outside entity goods/tax references; never fabricate official tax.
