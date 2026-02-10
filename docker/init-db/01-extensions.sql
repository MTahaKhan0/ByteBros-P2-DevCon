-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create application database (if not already present)
SELECT 'CREATE DATABASE or_scheduler'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'or_scheduler')
\gexec
