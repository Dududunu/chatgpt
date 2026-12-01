# Razem — rodzinny planer v0.1
Statyczna PWA. GitHub Pages + Supabase. Obecnie tryb demonstracyjny, bez synchronizacji.
Stary kod treningowy zachowany na backup-before-razem-2026-12-01.
Nie wpisuj prywatnych danych w demonstracji. Schema.sql dodaje osobne tabele; nie usuwaj starych tabel.
Przed włączeniem konfiguracji online sprawdź RLS dla trzech typów użytkowników, skonfiguruj autoryzację e-mail OTP (create_user=false, szablon zawierający kod Token), wysyłkę SMTP, dodaj wybrane konta do family_members. W config.js użyj wyłącznie publicznego klucza publishable. Nie umieszczaj danych prywatnych ani klucza serwisowego w repozytorium. Tryb online odświeża dane co 15 sekund, sesje są w pamięci, brak szyfrowania end-to-end.
