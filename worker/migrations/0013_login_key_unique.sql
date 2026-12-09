-- One account per login as people read it (see 0012).
CREATE UNIQUE INDEX users_login_key ON users (login_key);
