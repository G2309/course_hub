# Course Hub

Plataforma de cursos con catálogo, inscripciones de alumnos y empresas, cuestionarios, progreso, acceso a videos, cobros por webhook, correo y certificados en PDF. La API usa Fastify y la web usa React.

## Requisitos

- Node 24
- pnpm 12.9.0
- PostgreSQL 17 para correr sin contenedores
- Docker con Compose para el entorno local completo

## Estado del desarrollo

El código funcional está en `main` y en las ramas `feat`, `fix`, `test` y `release`. Cada cambio se desarrolla en su rama y se mergea a `main`. La documentación vive aparte en la rama `docs`.

```bash
git log --oneline --graph --decorate --all -12
git branch -vv
pnpm test
```

## Ver la aplicación en local

La forma más rápida es con contenedores. Incluye PostgreSQL, migraciones, datos de prueba, API y web.

```bash
cp .env.example .env
cp config/branding.example.json config/branding.json
docker compose up --build
```

Abre `http://localhost:8080` para ver la web. Comprueba la API con `curl http://localhost:3000/health` y el contenedor web con `curl http://localhost:8080/healthz`. Para bajar todo usa `docker compose down`. Agrega `-v` si también quieres borrar la base.

`docker-compose.yml`, `Dockerfile.web` y `nginx.conf` son solo para local. En producción la API va en Railway y el frontend en Cloudflare Pages.

## Correr sin contenedores

Con PostgreSQL en `localhost:5432`, exporta las variables y levanta los dos procesos.

```bash
pnpm install
set -a && . ./.env && set +a
pnpm migrate
pnpm seed
pnpm dev
```

En otra terminal:

```bash
pnpm --filter course-hub-web dev
```

Abre `http://localhost:5173`. Vite envía `/api` al puerto 3000.

## Datos de prueba

El entorno local se puebla solo. `docker compose up --build` corre el servicio `seed` después de las migraciones y deja 6 cursos, 12 lecciones y 14 preguntas de ejemplo de seguridad y salud ocupacional. Sin contenedores, corre `pnpm seed` después de `pnpm migrate`.

`db/seed.sql` usa identificadores fijos y `ON CONFLICT DO NOTHING`, así que es idempotente y no borra lo que ya exista. Solo se ejecuta en local, nunca en Railway ni en Cloudflare Pages. También inscribe a todas las cuentas existentes en los cursos de prueba. Si creas una cuenta nueva después de levantar el stack, vuelve a correr `docker compose up -d` o `pnpm seed` para inscribirla.

Todavía no hay usuarios precargados. Crea una cuenta desde la pantalla de ingreso con una contraseña de al menos 8 caracteres y el volumen `pgdata` la conserva entre reinicios. Para ver el panel de administración, promueve ese correo:

```bash
docker compose exec -T db psql -U course_hub -d course_hub -c "UPDATE auth.\"user\" SET role = 'admin' WHERE email = 'tu-correo@ejemplo.com';"
```

Los videos de las lecciones son demostrativos y apuntan a Bunny Stream, así que hasta conectar credenciales reales el reproductor muestra el aviso de video no disponible.

Una lección sin cuestionario se completa con el botón «Marcar lección como completada» y así desbloquea la siguiente.

## Retroalimentación de la presentación

Cuatro mejoras pedidas tras la presentación, con la estructura lista y los cuerpos pendientes:

1. **Contenido además de video**: `app.lesson_blocks` guarda bloques `text`, `image` e `interactive` por lección. El alumno los ve con `GET /api/lessons/:id/blocks` y el admin los crea en la pestaña «Contenido» con `POST /api/admin/lesson-blocks`. El payload se valida en `apps/api/src/content.ts` y en `apps/web/src/courseContent.ts`; el render es `apps/web/src/components/LessonBlocks.tsx`.
2. **Curso gratis, certificado de pago**: `app.courses.certificate_price_cents` y `app.payments.purpose` (`course` o `certificate`). La regla vive en `apps/api/src/pricing.ts`; `GET /api/certificates/:courseId/status` y `POST /api/certificates/:courseId/checkout` alimentan la pantalla de certificado. El webhook de QPayPro distingue el propósito con `event: "certificate.succeeded"`.
3. **Más paleta Vitaris**: `apps/web/src/palette.ts` deriva 12 tokens desde `config/branding.json` y `applyBrand` los escribe como variables CSS; `theme.css` usa esos tokens en bloques, pagos, barra lateral y botones.
4. **Editar el nombre antes de certificar**: `PATCH /api/me/name` con validación en `apps/api/src/profile.ts`; `app.certificates.recipient_name` congela el nombre al emitir el PDF.

`apps/api/src/scripts/migrate.ts` aplica todos los `db/migrations/*.sql` en orden, así que `0002_content_certificates.sql` corre en local y en Railway. Estas funciones están en modo esqueleto: `pnpm typecheck` y `pnpm build` pasan, y los tests nuevos definen el comportamiento que falta por implementar.

## Videos

Los videos se alojan en Bunny Stream. Este repositorio NO tiene un endpoint para subirlos. `GET /api/lessons/:id/video` solo firma la URL de reproducción con `BUNNY_STREAM_TOKEN_AUTH_KEY` y exige sesión e inscripción activa.

El flujo actual para publicar un video:

1. Sube el archivo al panel de Bunny Stream o a su API y copia el GUID del video.
2. En el panel de administración crea la lección y pega ese GUID en «Identificador del video en Bunny».
3. La API guarda `bunny_video_id` y genera la URL firmada al reproducir la lección.

Para subir desde la propia aplicación haría falta un endpoint nuevo que cree el objeto de video en Bunny y reciba el archivo, con una clave de administración de Bunny en variable de entorno, nunca en el repositorio, validación de tipo y tamaño, y control de acceso de administrador. No está implementado todavía y se añadiría como una tarea aparte.

## Verificaciones

```bash
pnpm test
pnpm typecheck
pnpm build
```

## Marca y diseño

Cambia los datos de marca solo en `config/branding.json`. `design.md` define la estructura visual de LinkedIn Learning con la paleta de Vitaris y ya está aplicado en `apps/web/src/theme.css`.

El logo de Vitaris está en `apps/web/public/vitaris-mark.jpg` y se usa como favicon y en la topbar. `logoUrl` en `config/branding.json` permite reemplazarlo por otra ruta o URL.

## Despliegue

Railway no despliega `docker-compose.yml`. Crea un servicio por pieza desde el mismo repositorio.

### API en Railway

1. Crea el proyecto y agrega PostgreSQL gestionado.
2. Crea el servicio `api`, conecta el repositorio y usa `Dockerfile.api`. `railway.json` ya fija el builder y `startCommand: node apps/api/dist/server.js`.
3. Railway inyecta `DATABASE_URL` desde el servicio de PostgreSQL. Completa el resto de las variables de `.env.example`, en especial `BETTER_AUTH_URL`, `TRUSTED_ORIGINS`, `CORS_ORIGINS`, `APP_NAME`, `BETTER_AUTH_SECRET`, `EMAIL_FROM`, `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_TOKEN_AUTH_KEY` y `QPAYPRO_WEBHOOK_SECRET`.
4. Genera el dominio público de la API y corre las migraciones contra esa base con `DATABASE_URL` de Railway y `pnpm migrate`.
5. Comprueba `https://api.tudominio.com/health`.

`config/branding.json` está ignorado por git y no llega a Railway. Para usar la marca real, súbelo al repositorio o móntalo como volumen y apunta `BRANDING_PATH` a ese archivo. Sin él la API cae en `config/branding.example.json`.

`railway.web.json` se eliminó porque el frontend no se despliega en Railway.

### Frontend en Cloudflare Pages

1. Conecta el repositorio a Cloudflare Pages.
2. Comando de build: `pnpm --filter course-hub-web build`.
3. Directorio de salida: `apps/web/dist`.
4. Variable de build: `VITE_API_URL` con el origen de la API, por ejemplo `https://api.tudominio.com`. El frontend agrega `/api` a ese origen.
5. Agrega el dominio de Pages a `CORS_ORIGINS` y `TRUSTED_ORIGINS` en Railway, separado por comas.
6. Usa subdominios del mismo dominio para la API y el frontend, por ejemplo `api.tudominio.com` y `cursos.tudominio.com`, para que las cookies de sesión no sean de terceros.
7. Mueve el CNAME en Cloudflare al dominio final.

Con `VITE_API_URL` vacío, el frontend usa `/api` relativo, que es lo que necesitan Vite y nginx en local.

## Cambio de cuenta en Railway

Usa el mismo repositorio y las mismas variables de entorno en la cuenta nueva. Apunta `DATABASE_URL` a la base nueva y restaura el dump.

```bash
bash scripts/restore-db.sh latest.dump
```

Después mueve el CNAME en Cloudflare al dominio nuevo.

## Respaldo

El respaldo genera `latest.dump` y 5 copias fechadas en el almacenamiento configurado. Al subir una copia nueva se elimina la más antigua, así que se conservan solo esas 5 copias además de `latest.dump`.
