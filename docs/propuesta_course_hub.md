# Propuesta: Academia Vitaris

## Qué incluye la plataforma

| Función | Detalle |
| --- | --- |
| Cuentas de alumnos | Registro, inicio de sesión, verificación de correo y recuperación de contraseña |
| Catálogo de cursos | Página con los cursos disponibles y su precio |
| Página del curso | Lista de lecciones en orden con videos y cuestionarios intercalados |
| Cuestionarios | Preguntas de opción múltiple, calificación automática, pistas al equivocarse y avance al acertar |
| Progreso del alumno | Lecciones completadas y notas de cada cuestionario |
| Pagos en línea | Cobro con tarjeta en quetzales con QPayPro Premium |
| Inscripción manual | Para alumnos que pagan por depósito o transferencia |
| Inscripción corporativa | La empresa paga la totalidad y se crean cuentas para sus empleados |
| Panel de administración | Subir videos, crear cuestionarios y ver alumnos inscritos |
| Certificado | Certificado en PDF al terminar el curso |
| Correos automáticos | Bienvenida, recibo de pago y recuperación de contraseña |
| Diseño para celular | Pensado primero para verse bien en el teléfono |

## Identidad y configuración confirmada

| Dato | Valor |
| --- | --- |
| Nombre de la plataforma | Academia Vitaris |
| Correo de notificaciones y soporte | contacto@vitaris.com.gt |
| Dominio | `.com` nuevo en Cloudflare Registrar |
| Pasarela de pago | QPayPro plan Premium, Q195/mes más comisión desde 3.5% + Q2.95 por transacción, a confirmar |
| Administrador | El doctor, con verificación en dos pasos |
| Material de marca | Guía de marca, logo y muestra de certificado en `docs/assets/vitaris/` |
| Colores del logo | Azul marino, turquesa y verde, según el material adjunto |
| Certificado | Se toma como base la muestra `muestra-encabezado-B.pdf` |
| Empresas | La empresa paga la totalidad y se crean cuentas para sus empleados. No se usan códigos individuales |

## Plan de trabajo y horas hombre

| # | Actividad | Qué se hace | Horas |
| --- | --- | --- | --- |
| 1 | Análisis y planificación | Definición de la estructura de cursos, lecciones y cuestionarios | 10 |
| 2 | Diseño de interfaz | Bocetos de pantallas, colores, tipografía, versión para celular | 12 |
| 3 | Configuración del proyecto | Repositorio, Railway, Cloudflare, dominio, entornos de prueba y producción | 8 |
| 4 | Base de datos | Tablas de usuarios, cursos, lecciones, preguntas, inscripciones, progreso y pagos | 10 |
| 5 | Cuentas y login | Registro, verificación de correo, recuperación de contraseña, sesiones, roles, verificación en dos pasos | 16 |
| 6 | Catálogo y página del curso | Lista de cursos, detalle del curso, lista de lecciones en orden | 12 |
| 7 | Integración de video | Conexión con Bunny, URLs firmadas, reproductor, correo del alumno sobre el video | 12 |
| 8 | Cuestionarios | Creación de preguntas, calificación en el servidor, pistas al equivocarse y desbloqueo de lecciones | 18 |
| 9 | Progreso del alumno | Lecciones completadas, notas, porcentaje de avance | 8 |
| 10 | Integración de pagos | Cobro con QPayPro, confirmación del pago, inscripción automática, pruebas en modo de prueba | 16 |
| 11 | Inscripción manual | Inscribir alumnos que pagan por depósito o transferencia | 4 |
| 12 | Panel de administración | Subir videos, crear y editar cuestionarios, ver alumnos y ventas | 16 |
| 13 | Certificado | Generación del certificado en PDF al terminar el curso | 8 |
| 14 | Correos automáticos | Bienvenida, recibo de pago, recuperación de contraseña | 6 |
| 15 | Seguridad | Límite de intentos, límite de sesiones, encabezados de seguridad, respaldos semanales, revisión final | 8 |
| 16 | Pruebas y correcciones | Pruebas en computadora y celular, corrección de errores, 2 rondas de ajustes | 10 |
| 17 | Publicación y capacitación | Puesta en línea y capacitación para usar el panel | 6 |
|  |  | **Total** | **180** |

## Tecnología

| Parte | Herramienta |
| --- | --- |
| Interfaz | Vite + React + TypeScript + Tailwind CSS |
| Servidor | Node.js + Fastify |
| Base de datos | PostgreSQL |
| Cuentas y sesiones | Better Auth |
| Hosting | Railway |
| Video | Bunny Stream |
| Pagos | QPayPro |
| Correos | Resend |
| Dominio, HTTPS y protección | Cloudflare |

## Seguridad

| Riesgo | Cómo se protege |
| --- | --- |
| Acceso a cursos sin pagar | Cada lección y cada video revisan que el alumno esté inscrito |
| Pagos falsos | Cada pago se confirma directamente con QPayPro |
| Videos compartidos o descargados | URLs firmadas que vencen en pocas horas y correo del alumno visible sobre el video |
| Cuentas compartidas | Una sesión activa por alumno |
| Copiar respuestas de cuestionarios | Las respuestas correctas nunca llegan al navegador. Si el alumno se equivoca, recibe una pista para corregir sin volver a ver una hora de video |
| Robo de contraseñas | Contraseñas cifradas y límite de intentos de inicio de sesión |
| Cuenta de administrador robada | Verificación en dos pasos |
| Ataques al sitio | Protección de Cloudflare y conexión HTTPS |
| Pérdida de información | Respaldo semanal de la base de datos, con copia en Google Drive o iCloud a confirmar |

## Video

| Ajuste | Valor |
| --- | --- |
| Resolución | 720p, con 1080p en lecciones con texto pequeño |
| Calidad adaptativa | Se ajusta al internet de cada alumno |
| Formato para grabar | MP4, H.264 |

## Video: proveedor y costo estimado

Se propone **Bunny Stream** para alojar las lecciones. La decisión se tomó comparando los servicios que permiten controlar el acceso a videos de pago.

Bunny Stream incluye URLs firmadas con token. Son enlaces que vencen en pocas horas. También incluye bloqueo de hotlink y marca de agua sin costo adicional.

| Concepto | Bunny Stream | Cloudflare Stream | Mux |
| --- | --- | --- | --- |
| Codificación | Gratis | Gratis | Gratis en 1080p basic. Plus desde $0.03125/min |
| Almacenamiento | Desde $0.01/GB al mes | $5/mes por bloque de 1,000 minutos | $0.003/min al mes |
| Entrega | Desde $0.005/GB | $1 por cada 1,000 minutos | $0.001/min después de 100,000 min gratis al mes |
| Mínimo o crédito | $1/mes | Bloque de $5/mes | $20 de crédito mensual en PAYG |
| Seguridad incluida | URLs firmadas con token, bloqueo de hotlink y marca de agua | URLs firmadas | URLs firmadas y restricción de dominio y referidor |
| Página de precios | [bunny.net/pricing/stream](https://bunny.net/pricing/stream) | [developers.cloudflare.com/stream/pricing](https://developers.cloudflare.com/stream/pricing/) | [mux.com/pricing/video](https://www.mux.com/pricing/video) |

**Estimado para el curso más largo.** 5 horas (300 minutos) repartidas en 3 videos de 1 a 2 horas, H.264, 720p a ~4 Mbps y 1080p a ~8 Mbps, con ~10% de sobrecarga.

| Resolución | Tamaño del curso | Almacenamiento Bunny | Entrega por alumno | 1 alumno | 5 alumnos | 10 alumnos | 100 alumnos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 720p | ~10 GB | ~$0.10 | ~$0.05 | ~$0.05 | ~$0.25 | ~$0.50 | ~$5 |
| 1080p | ~20 GB | ~$0.20 | ~$0.10 | ~$0.10 | ~$0.50 | ~$1 | ~$10 |

Cloudflare Stream es más caro. Mux no incluye marca de agua.

Bunny Stream es la opción presentada. Mantiene 720p y 1080p nítidos e incluye enlaces firmados con expiración y marca de agua sin costo adicional. El gasto estimado con 100 alumnos es de ~$10 en 1080p, más el mínimo de $1. Las tarifas se revisan antes de contratar.

## Plan de ejecución

| Fase | Horas | Entregable |
| --- | --- | --- |
| 1. Análisis y configuración | 18 | Estructura de cursos y entornos listos en Railway y Cloudflare |
| 2. Diseño de interfaz | 12 | Pantallas de celular y escritorio aprobadas |
| 3. Base de datos y cuentas | 26 | Login, recuperación, roles y verificación en dos pasos |
| 4. Catálogo y video | 24 | Cursos visibles y lecciones con video protegido |
| 5. Cuestionarios y progreso | 26 | Calificación en el servidor, pistas al equivocarse y avance guardado |
| 6. Pagos e inscripción | 20 | Cobro con QPayPro e inscripción manual |
| 7. Panel, certificado y correos | 30 | Panel de administración, certificado en PDF y correos automáticos |
| 8. Seguridad, pruebas y entrega | 24 | Respaldos, pruebas, 2 rondas de ajustes, publicación y capacitación |
| **Total** | **180** |  |

La suma de las 17 actividades es 180 horas. El desglose de actividades por branch está en `docs/06_roadmap.md`.

Las horas alcanzan si el cliente entrega videos y preguntas antes de integrar el video, aprueba el diseño antes de construir la interfaz, define los precios y da acceso a su cuenta de QPayPro Premium antes de integrar pagos. No hay margen para cambios de alcance. Cualquier demora o ajuste adicional se reprograma. Si se desea un colchón, se pueden sumar unas 27 horas, un 15%.

### Pasos para integrar el video

1. Crear la cuenta y la biblioteca en Bunny Stream, con región Standard para Latinoamérica.
2. Guardar las claves de acceso como variables de entorno en Railway, nunca en el repositorio.
3. Subir los videos desde el panel o por API con TUS reanudable, indicado para archivos de 1 a 2 horas.
4. Activar URLs firmadas con token que vencen en pocas horas y la marca de agua con el correo del alumno.
5. Revisar la inscripción en el servidor antes de entregar cada URL firmada.
6. Integrar el reproductor con HLS adaptativo, 720p como calidad estándar y 1080p como límite.
7. Probar enlace vencido, hotlink, marca de agua, reproducción en celular y reanudación de subida.
8. Revisar el consumo de almacenamiento y entrega al cierre de cada mes.

## Inversión

### Desarrollo

| Concepto | Valor |
| --- | --- |
| Horas de desarrollo | 180 horas |
| Tarifa por hora | Q14/hora |
| Total desarrollo | Q2,520 |

### Mantenimiento mensual

| Concepto | Valor |
| --- | --- |
| Mantenimiento | 20% de cada venta |
| Horas incluidas | Hasta 5 horas mensuales para cambios, actualizaciones, soporte técnico, seguridad y respaldos |

## Costo mensual para mantener la página

| Concepto | Costo |
| --- | --- |
| Hosting en Railway | $5/mes |
| Dominio en Cloudflare Registrar | A confirmar |
| DNS, HTTPS y protección en Cloudflare | $0 |
| Video en Bunny Stream | Incluido en el mantenimiento |
| Correos en Resend | Incluidos en el mantenimiento |

## Responsabilidades de cada parte

| Responsabilidad | Cliente | Desarrollador |
| --- | --- | --- |
| Grabar los videos y crear las preguntas | Sí |  |
| Definir el precio de cada curso | Sí |  |
| Mantener la cuenta de QPayPro Premium y dar acceso al modo de prueba | Sí |  |
| Cargo de QPayPro por transacción | Sí |  |
| Emitir factura electrónica (FEL) por cada venta | Sí |  |
| Desarrollar y publicar la plataforma |  | Sí |
| Dominio y cuenta de Railway | Sí |  |
| Entrega y administración del hosting en Railway, video y correos |  | Sí |
| Mantenimiento, respaldos y seguridad, hasta 5 h/mes |  | Sí |
| Soporte técnico a alumnos |  | Sí |
| Capacitación para usar el panel |  | Sí |
