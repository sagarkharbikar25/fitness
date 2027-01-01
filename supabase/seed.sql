-- Seed fixed demo profiles (User 1 & User 2)
insert into profiles (id, display_name, avatar_emoji) values
  ('11111111-1111-1111-1111-111111111111', 'User 1', ''),
  ('22222222-2222-2222-2222-222222222222', 'User 2', '')
on conflict (id) do update set display_name = excluded.display_name;
