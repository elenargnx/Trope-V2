# Trope

PWA mobile-first en français pour suivre ses lectures et gérer une bibliothèque personnelle.

## Démarrer

```sh
npm install
cp .env.example .env.local
```

Renseignez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` depuis les paramètres de votre projet Supabase, puis lancez `npm run dev`. Vous pouvez aussi définir `VITE_GOOGLE_BOOKS_API_KEY` pour authentifier les recherches Google Books et réduire les erreurs de quota (HTTP 429). Cette clé est envoyée depuis le navigateur : limitez-la dans Google Cloud aux API et origines nécessaires. Sans configuration Supabase, l’application s’ouvre en mode démo local ; aucune donnée de démonstration n’est envoyée à un service distant.

Dans Supabase, créez le bucket public `book-covers`, puis appliquez `supabase/policies.sql` pour activer les politiques RLS, isoler les profils et listes personnelles, et autoriser les utilisateurs connectés à importer des couvertures. La table `books` contient des métadonnées partagées, tandis que `user_books` et `profiles` restent privés. Le client utilise la clé publique/anon uniquement : ne placez jamais de clé `service_role` dans les variables `VITE_*`.

L’inscription envoie le prénom dans les métadonnées Supabase Auth. La première connexion crée le profil correspondant si nécessaire. Les couvertures et détails recherchés sont récupérés à la demande depuis l’API publique Google Books.

## PWA et vérification

Le manifeste et le service worker mettent en cache le shell de l’application uniquement (pas de réponses Supabase ni de données privées). Utilisez un hébergement HTTPS pour installer l’application sur mobile.

```sh
npm run build
```
