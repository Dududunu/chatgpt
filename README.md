# Razem — rodzinny planer v0.1
Statyczna PWA. GitHub Pages + Supabase. Tryb online: Supabase, dostęp przez listę family_members. Zadania synchronizowane przez okresowe odświeżanie co 15 sekund.
Stary kod treningowy zachowany na backup-before-razem-2026-12-01.
Nie wpisuj prywatnych danych w demonstracji. Schema.sql dodaje osobne tabele; nie usuwaj starych tabel.
RLS zweryfikowane dla członka, innego zalogowanego użytkownika i anon. Logowanie przez magic link lub OTP, zależnie od szablonu. W panelu Auth sprawdź URL Configuration, dostarczanie wiadomości SMTP i dodaj konta członków do family_members. W config.js użyj wyłącznie publicznego klucza publishable. Nie umieszczaj danych prywatnych ani klucza serwisowego w repozytorium. Tryb online odświeża dane co 15 sekund, sesje są w pamięci, brak szyfrowania end-to-end.

## Web Push v0.3
Powiadomienia na urządzenie, zdarzenia innych członków, przypomnienie 5/15/30/60 min, plan dzienny, niedzielny raport, godziny ciszy (Europe/Warsaw). iOS 16.4+ wymaga PWA na ekranie początkowym i zgody. Supabase Edge Function razem-push, cron co minutę przy aktywnych subskrypcjach. Wyciszenie pomija zdarzenia w danym oknie; szczegóły są domyślnie ukryte. Wysyłka zależy od systemu i dostawcy push. Test dostarczenia wymaga urządzenia.
