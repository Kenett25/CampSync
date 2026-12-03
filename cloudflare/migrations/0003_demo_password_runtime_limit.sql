UPDATE users
SET password_hash = 'pbkdf2:100000:campsync-demo-2026:e958377c3151391d4c3c265a24a2d36edc937a4c15abf6030f692e09cf84121a'
WHERE email = 'demo@campsync.test'
  AND password_hash LIKE 'pbkdf2:120000:%';
