# Course Hub

Plataforma de cursos con catálogo, inscripciones de alumnos y empresas, cuestionarios, progreso, acceso a videos, cobros por webhook, correo y certificados en PDF. La API usa Fastify y la web usa React.

## Requisitos

- Node 24
- pnpm 12
- PostgreSQL 17 y Docker con Compose para el entorno completo

## Puesta en marcha

Copia las plantillas y rellena tus propios valores.

```bash
cp .env.example .env
cp config/branding.example.json config/branding.json
```

Con tu base PostgreSQL en marcha y `DATABASE_URL` apuntando a ella:

```bash
pnpm install
pnpm migrate
pnpm dev
```

`pnpm dev` levanta la API en el puerto 3000. Para ver la web, abre otra terminal y ejecuta `pnpm --filter course-hub-web dev`. La web envía sus llamadas a `/api` en esa API.

Para levantar todo con Docker:

```bash
docker compose up --build
```

La web queda disponible en `http://localhost:8080`.

## Verificaciones

```bash
pnpm test
pnpm typecheck
pnpm build
```

## Marca y diseño

Cambia los datos de marca solo en `config/branding.json`. El diseño de la interfaz se define después en `design.md`.

## Cambio de cuenta en Railway

Usa el mismo repositorio y las mismas variables de entorno en la cuenta nueva. Apunta `DATABASE_URL` a la base nueva y restaura el dump.

```bash
bash scripts/restore-db.sh latest.dump
```

Después mueve el CNAME en Cloudflare al dominio nuevo.

## Respaldo

El respaldo genera `latest.dump` y 5 copias fechadas en el almacenamiento configurado. Al subir una copia nueva se elimina la más antigua, así que se conservan solo esas 5 copias además de `latest.dump`.
