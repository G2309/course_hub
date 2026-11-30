# 06 — Roadmap

## Objetivo

Entregar la plataforma de cursos de Academia Vitaris con 110 horas de desarrollo.

## Honorarios

| Concepto | Valor |
| --- | --- |
| Horas de desarrollo | 110 |
| Tarifa por hora | Q30/hora |
| Total acordado en la propuesta | Q3,300 |

Opción elegida: **110 horas a Q30/hora, total Q3,300**. La propuesta ya registra ese monto.

## Actividades por branch

| Branch | # | Actividad | Horas |
| --- | --- | --- | --- |
| `feat/fundamentos` | 1 | Análisis y planificación de cursos, lecciones y cuestionarios | 6 |
| `feat/fundamentos` | 3 | Configuración del proyecto, repositorio, Railway, Cloudflare, dominio y entornos | 5 |
| `feat/diseno` | 2 | Diseño de interfaz, bocetos, colores, tipografía y versión celular | 7 |
| `feat/base-datos` | 4 | Base de datos, usuarios, cursos, lecciones, preguntas, inscripciones, progreso y pagos | 6 |
| `feat/autenticacion` | 5 | Cuentas y login, registro, verificación, recuperación, sesiones, roles y 2FA | 10 |
| `feat/catalogo` | 6 | Catálogo y página del curso, lista de cursos, detalle y lecciones en orden | 7 |
| `feat/video` | 7 | Integración de video, Bunny, URLs firmadas, reproductor y correo del alumno | 7 |
| `feat/cuestionarios` | 8 | Cuestionarios, preguntas, calificación en servidor, pistas y desbloqueo | 11 |
| `feat/cuestionarios` | 9 | Progreso del alumno, lecciones completadas, notas y porcentaje de avance | 5 |
| `feat/pagos` | 10 | Integración de pagos, QPayPro Premium, confirmación e inscripción automática | 10 |
| `feat/pagos` | 11 | Inscripción corporativa, la empresa paga y se crean cuentas para empleados | 2 |
| `feat/panel` | 12 | Panel de administración, videos, preguntas, alumnos y ventas | 10 |
| `feat/certificado` | 13 | Certificado en PDF con la plantilla de Vitaris | 5 |
| `feat/correos` | 14 | Correos automáticos, bienvenida, recibo y recuperación | 4 |
| `fix/seguridad` | 15 | Seguridad, límites, sesiones, encabezados, respaldos y revisión final | 5 |
| `test/integracion` | 16 | Pruebas en celular y computadora y 2 rondas de ajustes | 6 |
| `release/entrega` | 17 | Publicación y capacitación para usar el panel | 4 |
|  |  | **Total** | **110** |

La documentación vive en la rama `docs`, fuera de estas 110 horas. El pipeline de CI/CD se trabajará en ramas `ci/...` cuando se apruebe, también fuera de este total.

## Hitos de aceptación

- Diseño aprobado.
- Videos y preguntas entregados.
- Precios definidos y acceso a QPayPro Premium disponible.
- Dos rondas de ajustes cerradas.
- Plataforma publicada y capacitación realizada.

## Entregable final

Plataforma publicada con dominio en Cloudflare, backend y base de datos en Railway, video en Bunny, cobros con QPayPro Premium, correos en Resend, certificado con la identidad de Vitaris, respaldo semanal, soporte y capacitación del panel.
