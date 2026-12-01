# Razem — rodzinny planer v0.1
Statyczna PWA. GitHub Pages + Supabase. Tryb online: Supabase, dostęp przez listę family_members. Zadania synchronizowane przez okresowe odświeżanie co 15 sekund.
Stary kod treningowy zachowany na backup-before-razem-2026-12-01.
Nie wpisuj prywatnych danych w demonstracji. Schema.sql dodaje osobne tabele; nie usuwaj starych tabel.
RLS zweryfikowane dla członka, innego zalogowanego użytkownika i anon. Logowanie przez magic link lub OTP, zależnie od szablonu. W panelu Auth sprawdź URL Configuration, dostarczanie wiadomości SMTP i dodaj konta członków do family_members. W config.js użyj wyłącznie publicznego klucza publishable. Nie umieszczaj danych prywatnych ani klucza serwisowego w repozytorium. Tryb online odświeża dane co 15 sekund, sesje są w pamięci, brak szyfrowania end-to-end.
