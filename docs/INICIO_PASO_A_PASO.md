# Instrucciones exactas
1. Descomprima el ZIP y abra la carpeta `SIGEMU` en Visual Studio Code.
2. Abra Terminal > New Terminal.
3. En PowerShell ejecute: `Copy-Item .env.example .env`.
4. Ejecute: `docker compose up --build -d`.
5. Espere y ejecute: `docker compose ps`.
6. Abra `http://localhost:5173`.
7. Ingrese con usuario `admin` y contraseña `Admin123*`.
8. Confirme que aparecen 30 estudiantes.
9. Cree un estudiante de prueba.
10. Abra `http://localhost:8000/docs` y pruebe `/api/v1/health`.

## Publicar en GitHub
Cree en GitHub un repositorio vacío llamado SIGEMU. En la terminal:
```
git init
git add .
git commit -m "SIGEMU versión inicial funcional"
git branch -M main
git remote add origin https://github.com/SU_USUARIO/SIGEMU.git
git push -u origin main
```
No suba `.env`; `.gitignore` ya lo excluye.

## Si falla
- `docker compose logs -f`
- Reinicio limpio: `docker compose down -v`
- Luego: `docker compose up --build -d`
