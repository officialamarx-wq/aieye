-- Run once, after 0001_init.sql, with your own Google email(s).
-- Founders can see every company, so they are only added here, never from the app.
insert into public.invites (email, role) values
  (lower('YOUR-GOOGLE-EMAIL@gmail.com'), 'founder');
