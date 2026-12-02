#!/bin/bash
set -e

echo "Pushing Prisma schema..."
npx prisma db push

echo "Generating Prisma client..."
npx prisma generate

echo "Seeding database..."
node seed.js || echo "Seed skipped (data may already exist)"

echo "Starting server..."
node src/server.js