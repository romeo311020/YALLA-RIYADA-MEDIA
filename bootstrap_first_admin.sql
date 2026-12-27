-- Run ONCE in the SQL Editor, after creating your first user in
-- Authentication -> Users -> Add user (tick "Auto Confirm User").
-- Replace the e-mail below with that user's e-mail.
update public.profiles
   set role = 'ADMIN', is_active = true
 where lower(email) = lower('PUT_YOUR_EMAIL_HERE');

-- Expected result: "UPDATE 1". If it says "UPDATE 0", the e-mail does not match.
