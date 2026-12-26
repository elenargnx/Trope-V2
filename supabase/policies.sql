-- Apply in the Supabase SQL editor after creating the tables; rerun when these policies change.
-- Book metadata is shared; personal reading records and profiles are private.

alter table public.profiles enable row level security;
alter table public.user_books enable row level security;
alter table public.books enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "user_books_select_own" on public.user_books;
create policy "user_books_select_own" on public.user_books
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "user_books_insert_own" on public.user_books;
create policy "user_books_insert_own" on public.user_books
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "user_books_update_own" on public.user_books;
create policy "user_books_update_own" on public.user_books
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists "user_books_delete_own" on public.user_books;
create policy "user_books_delete_own" on public.user_books
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "books_select_authenticated" on public.books;
create policy "books_select_authenticated" on public.books
  for select to authenticated using (true);
drop policy if exists "books_insert_own" on public.books;
create policy "books_insert_own" on public.books
  for insert to authenticated with check (created_by = (select auth.uid()));
drop policy if exists "books_update_own" on public.books;
create policy "books_update_own" on public.books
  for update to authenticated using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));
drop policy if exists "books_update_synopsis_authenticated" on public.books;
drop policy if exists "books_update_metadata_authenticated" on public.books;
create policy "books_update_metadata_authenticated" on public.books
  for update to authenticated using (true) with check (true);
drop policy if exists "books_delete_own" on public.books;
create policy "books_delete_own" on public.books
  for delete to authenticated using (created_by = (select auth.uid()));

-- Book records are shared; readers may correct catalogue metadata but not ownership.
revoke update on public.books from authenticated;
grant update (ean, publisher, page_count, format, genre, series_name, series_position, synopsis, cover_url)
  on public.books to authenticated;

-- Allow signed-in readers to upload images to the public book-covers bucket.
drop policy if exists "book_covers_upload_authenticated" on storage.objects;
create policy "book_covers_upload_authenticated" on storage.objects
  for insert to authenticated with check (bucket_id = 'book-covers');
