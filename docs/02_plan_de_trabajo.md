# 02 — Plan de trabajo

Este plan acompaña la propuesta y presenta el trabajo por fases para un negocio familiar con hasta 5 alumnos al inicio.

## Fases y entregables

| Fase | Actividades de la propuesta | Horas | Entregable |
| --- | --- | --- | --- |
| 1. Análisis y configuración | 1, 3 | 11 | Estructura de cursos y entornos listos en Railway y Cloudflare |
| 2. Diseño de interfaz | 2 | 7 | Pantallas de celular y escritorio aprobadas |
| 3. Base de datos y cuentas | 4, 5 | 16 | Login, recuperación, roles y verificación en dos pasos |
| 4. Catálogo y video | 6, 7 | 14 | Cursos visibles y lecciones con video protegido |
| 5. Cuestionarios y progreso | 8, 9 | 16 | Calificación en el servidor, nota mínima y avance guardado |
| 6. Pagos e inscripción | 10, 11 | 12 | Cobro con QPayPro e inscripción manual |
| 7. Panel, certificado y correos | 12, 13, 14 | 19 | Panel de administración, certificado en PDF y correos automáticos |
| 8. Seguridad, pruebas y entrega | 15, 16, 17 | 15 | Respaldos, pruebas, 2 rondas de ajustes, publicación y capacitación |

Total: 110 horas.

## Honorarios

| Concepto | Valor |
| --- | --- |
| Horas de desarrollo | 110 |
| Tarifa por hora | Q30/hora |
| Total desarrollo | Q3,300 |
| Mantenimiento | 15% de cada venta, hasta 5 horas mensuales incluidas |

La forma de pago queda acordada de forma verbal.

## Pasos para integrar el video

1. Crear la cuenta y la biblioteca en Bunny Stream, con región Standard para Latinoamérica.
2. Guardar las claves de acceso como variables de entorno en Railway, nunca en el repositorio.
3. Subir los videos desde el panel o por API con TUS reanudable, indicado para archivos de 1 a 2 horas.
4. Activar URLs firmadas con token que vencen en pocas horas y la marca de agua con el correo del alumno.
5. Revisar la inscripción en el servidor antes de entregar cada URL firmada.
6. Integrar el reproductor con HLS adaptativo, 720p como calidad estándar y 1080p como límite.
7. Probar enlace vencido, hotlink, marca de agua, reproducción en celular y reanudación de subida.
8. Revisar el consumo de almacenamiento y entrega al cierre de cada mes.

## Checklist de entrega

- [ ] Cada lección verifica inscripción antes de entregar el video.
- [ ] Los enlaces de video vencen y muestran el correo del alumno.
- [ ] Los cuestionarios califican en el servidor y no envían respuestas correctas al navegador.
- [ ] El alumno recibe una pista cuando se equivoca, sin repetir una hora de video.
- [ ] El progreso y las notas se guardan por alumno.
- [ ] El cobro se confirma con QPayPro y la inscripción queda automática.
- [ ] El certificado en PDF se genera con la plantilla de Vitaris.
- [ ] Las inscripciones corporativas crean cuentas para los empleados cuando la empresa paga la totalidad.
- [ ] Los correos de bienvenida, recibo y recuperación llegan correctamente.
- [ ] Hay respaldo semanal de PostgreSQL y se probó una restauración.
- [ ] El panel de administración permite subir videos, crear preguntas y ver alumnos y ventas.
- [ ] Las pruebas pasan en celular y computadora y se cerraron las 2 rondas de ajustes.
- [ ] Está lista la capacitación para usar el panel.
