<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Store orders and PDV sales share sales/sale_items, with source and status; database RPCs compute prices and serialize request keys to prevent duplicate orders.
- Product images use private Storage objects; server-side URL signing accepts only paths read from permitted product rows, so private storage stays private.
- Shared store rules own complement selection and confirmed-sales summaries to keep storefront and reports consistent and testable.
