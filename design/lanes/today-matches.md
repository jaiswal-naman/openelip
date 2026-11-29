# Lane today-matches
Screens: 02-today-matches (Today → Matches view: 2-column match cards with a fit ring) and 03-today-why-not (donut filter + paginated reasons list, every reason that occurs, DECISIONS 5; use GET /v1/decisions/counts).
Owns: web/src/features/matches/* except the Home (Main) view, and web/src/features/brief/*. The Home view (Main) and app/app/today/page.tsx belong to the foundation lane; add your views through TodayView's existing view switch without restyling Home. Undo after Dismiss uses the new undismiss endpoint.
