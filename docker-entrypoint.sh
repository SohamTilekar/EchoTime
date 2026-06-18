#!/bin/sh
set -e

# Ensure SQLite data directory and upload directory exist
mkdir -p /app/db /app/uploads

# Execute passed command
exec "$@"
