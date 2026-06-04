-- Ensure default platform super admin exists for admin login bootstrap.
-- Password: ChangeMe123! (bcrypt hash cost 12)
INSERT INTO admin_users (email, password_hash, full_name)
VALUES (
    'admin@yourplatform.com',
    '$2a$12$LJ3m4ys3Lk0TSwHIeOUq3OOLp.QBDkyFOjcVl/7M3oiqyGEmVx44i',
    'Platform Admin'
)
ON CONFLICT (email) DO NOTHING;
