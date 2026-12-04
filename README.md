# Perfumes · Backend

API REST para consultar y administrar un catálogo de perfumes. Usa Node.js, Express y MySQL con `mysql2`. Las contraseñas se guardan como hashes de bcrypt y el inicio de sesión devuelve un JWT.

## Instalación

1. Abre `perfumes.sql` en MySQL Workbench y ejecútalo. El script prepara la base `esencia` y las tablas `usuarios` y `perfumes`.
2. Abre una terminal en la raíz de este repositorio y ejecuta `npm install`.
3. Crea `.env` al lado de `server.js` y completa los valores según tu instalación.

```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD="tu_clave_de_mysql"
DB_NAME=esencia
FRONTEND_URL=http://127.0.0.1:5500
JWT_SECRET=pega_aqui_tu_clave_generada
```

Genera la clave con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` y copia el resultado en `JWT_SECRET`. Mantén el archivo `.env` fuera del repositorio.

4. Ejecuta `npm start`. Prueba `GET http://127.0.0.1:3000/perfumes` para comprobar la conexión.

## Rutas

| Método y ruta | Función | Acceso | Éxito |
|---|---|---|---|
| `POST /auth/register` | Crear cuenta | Público | 201 |
| `POST /auth/login` | Obtener JWT | Público | 200 |
| `GET /auth/perfil` | Consultar nombre y rol | Cuenta con token | 200 |
| `GET /perfumes` | Listar perfumes | Público | 200 |
| `GET /perfumes/:id` | Consultar un perfume | Público | 200 |
| `POST /perfumes` | Crear un perfume | Admin | 201 |
| `PUT /perfumes/:id` | Guardar la ficha completa | Admin | 200 |
| `PATCH /perfumes/:id` | Actualizar los campos enviados | Admin | 200 |
| `DELETE /perfumes/:id` | Eliminar un perfume | Admin | 204 |

Los campos son `nombre`, `marca`, `precio`, `stock` e `imagen` opcional. MySQL genera el `id`. Los datos inválidos devuelven `400` con mensajes por campo cuando corresponde. Un token ausente, inválido o vencido devuelve `401`. Un cliente sin permiso recibe `403`. Un perfume que no existe devuelve `404`.

## Administrador y Postman

1. Importa `Esencia_API.postman_collection.json`. Incluye las nueve peticiones de la tabla.
2. Registra una cuenta de prueba. Cada cuenta nueva queda con rol `cliente`. Para habilitar un administrador local, identifica primero el ID de tu cuenta con la consulta de abajo y sustituye el `1` del ejemplo.

```sql
SELECT id, nombre, email, rol FROM esencia.usuarios;

UPDATE esencia.usuarios
SET rol = 'admin'
WHERE id = 1;
```

3. Inicia sesión y usa el JWT en `Authorization: Bearer <token>`. Si la colección usa `{{token}}`, define esa variable localmente en Postman con el token del login.
4. Crea un perfume y usa el ID devuelto para consultar, editar y eliminar ese registro de prueba. Intenta crear con una cuenta cliente para comprobar el `403`.

## Imágenes

`POST` y `PUT` aceptan `multipart/form-data`. El archivo se envía en el campo `foto` y los datos del perfume en campos de texto. Se admiten JPG, PNG y WebP de hasta 5 MB. El backend procesa la imagen y la guarda en `uploads/perfumes/`; MySQL conserva la ruta. Las fotos subidas en otro equipo dependen de los archivos que estén en esa carpeta.

La interfaz web está en el repositorio separado `perfumes-frontend`.
