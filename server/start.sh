#!/bin/bash
set -e

# Run database migrations
echo "Pushing Prisma schema..."
npx prisma db push --skip-generate

# Generate Prisma client
echo "Generating Prisma client..."
npx prisma generate

# Seed (only if needed — safe to re-run)
echo "Seeding database..."
node seed.js || echo "Seed skipped (data may already exist)"

# Start server
echo "Starting server..."
node src/server.js