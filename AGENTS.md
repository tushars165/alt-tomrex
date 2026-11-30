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

- All screen data goes through `src/services/portal.ts`, which calls the TOMREX server via `apiClient`/`apiService` when `VITE_API_BASE_URL` is set and falls back to the demo data in `src/lib/*` otherwise — keeps preview working without a server and keeps field-name mapping in one place.
