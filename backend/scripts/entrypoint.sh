#!/bin/bash

# Script para ejecutar migraciones y seed data
set -e

echo "Esperando a que PostgreSQL esté listo..."
while ! pg_isready -h db -p 5432 -U postgres; do
    sleep 1
done

echo "Ejecutando migraciones..."
python manage.py migrate --noinput

echo "Recolectando archivos estáticos..."
python manage.py collectstatic --noinput

echo "Creando superusuario si no existe..."
python manage.py shell << EOF
from django.contrib.auth import get_user_model
User = get_user_model()
if not User.objects.filter(username='admin').exists():
    User.objects.create_superuser('admin', 'admin@example.com', 'admin123')
    print('Superusuario creado: admin/admin123')
else:
    print('El superusuario ya existe')
EOF

echo "Cargando datos iniciales de ejercicios..."
python manage.py loaddata exercises.json || echo "No se encontraron datos iniciales o ya fueron cargados"

echo "Iniciando servidor..."
exec python manage.py runserver 0.0.0.0:8000