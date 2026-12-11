# Manual Técnico de Instalación y Despliegue

## 1. Requisitos del Sistema
- **Node.js:** v18 o superior (probado en v20 y v24).
- **MySQL:** 8.0 o MariaDB (XAMPP en entorno local o MySQL gestionado en la nube).
- **Dependencias principales:** `express`, `mysql2`, `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`.

## 2. Variables de Entorno (`backend/.env`)
Nunca subir `backend/.env` al repositorio (protegido en `.gitignore`). Usar `backend/.env.example` como base:

```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=escuela_db
JWT_SECRET=clave_secreta_segura
```

## 3. Instalación en Entorno Local
1. Clonar el repositorio y entrar a la carpeta del proyecto.
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Crear la base de datos y datos de prueba importando `database/escuela_db.sql` en MySQL.
4. Ejecutar pruebas automatizadas:
   ```bash
   npm test
   ```
5. Iniciar el servidor:
   ```bash
   npm start
   ```

## 4. Despliegue en Servidor (Producción desde `main`)

### Opción recomendada: Render (Web Service) + Base de datos MySQL en la nube (Railway / Aiven / Clever Cloud)
1. **Base de datos en la nube:**
   - Crear una instancia MySQL gratuita en Railway, Aiven o Clever Cloud.
   - Importar `database/escuela_db.sql` usando el cliente MySQL o phpMyAdmin/Workbench con los datos de conexión del proveedor.
2. **Servicio Web en Render:**
   - Conectar el repositorio de GitHub y seleccionar la rama **`main`**.
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - Configurar en **Environment Variables** las variables `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET` (Render asigna `PORT` automáticamente).
3. **Verificación post-despliegue:**
   - Abrir la URL pública asignada (`https://...onrender.com`).
   - Iniciar sesión con las credenciales de prueba (`secretaria@escuela.edu` y `docente@escuela.edu`) y verificar que los KPIs y reportes carguen correctamente.
