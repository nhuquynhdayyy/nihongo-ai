#!/bin/sh
set -e

echo "Đang đợi cơ sở dữ liệu sẵn sàng..."
until python -c "import psycopg2, os; psycopg2.connect(os.getenv('DATABASE_URL'))" 2>/dev/null; do
  sleep 1
done
echo "Cơ sở dữ liệu đã kết nối thành công!"

echo "Đang chạy migration cơ sở dữ liệu..."
alembic upgrade head

echo "Khởi động Uvicorn production server..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1