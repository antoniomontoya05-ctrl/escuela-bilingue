# Sistema Escolar (Sprints 1 - 6)

Proyecto web desarrollado en **Node.js (Express)** y **MySQL (XAMPP)** bajo arquitectura en capas / MVC.

## Requisitos previos
- Node.js (v18 o superior)
- XAMPP (Apache y MySQL activos)
- Visual Studio Code

## Instalación paso a paso

1. **Base de datos (XAMPP):**
   - Inicia **Apache** y **MySQL** en el panel de control de XAMPP.
   - Abre `http://localhost/phpmyadmin`.
   - Importa o ejecuta el archivo `database/escuela_db.sql`.

2. **Variables de entorno:**
   - Copia el archivo `backend/.env.example` y renómbralo a `backend/.env` (ya incluido listo para XAMPP por defecto).

3. **Dependencias y ejecución:**
   - Abre esta carpeta en Visual Studio Code.
   - Abre la terminal (`Ctrl + ñ`) y ejecuta:
     ```bash
     npm install
     npm start
     ```
   - Accede en tu navegador a `http://localhost:3000`.

## Credenciales de prueba
- **Rol Secretaría:** `secretaria@escuela.edu` | Contraseña: `123456`
- **Rol Docente:** `docente@escuela.edu` | Contraseña: `123456`
