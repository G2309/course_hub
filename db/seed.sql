BEGIN;

INSERT INTO app.courses (id, slug, title, description, price_cents, currency, published) VALUES
  ('a1000000-0000-4000-8000-000000000001', 'fundamentos-sso', 'Fundamentos de seguridad y salud ocupacional', 'Conceptos esenciales de la SST, marco legal y responsabilidades compartidas entre la empresa y el personal.', 0, 'GTQ', true),
  ('a1000000-0000-4000-8000-000000000002', 'evaluacion-de-riesgos', 'Identificación y evaluación de riesgos laborales', 'Metodologías para detectar peligros, valorar el riesgo y priorizar controles en cada puesto de trabajo.', 50000, 'GTQ', true),
  ('a1000000-0000-4000-8000-000000000003', 'equipo-de-proteccion-personal', 'Uso correcto del equipo de protección personal', 'Selección, colocación, inspección y vida útil del EPP según el tipo de riesgo presente.', 12500, 'GTQ', true),
  ('a1000000-0000-4000-8000-000000000004', 'primeros-auxilios', 'Primeros auxilios y respuesta a emergencias', 'Activación del plan de emergencia, valoración primaria y atención inicial de lesiones frecuentes.', 25000, 'GTQ', true),
  ('a1000000-0000-4000-8000-000000000005', 'ergonomia', 'Ergonomía y prevención de lesiones musculoesqueléticas', 'Ajuste del puesto, pausas activas, manipulación de cargas y señales de alarma temprana.', 17500, 'GTQ', true),
  ('a1000000-0000-4000-8000-000000000006', 'sustancias-quimicas', 'Manejo seguro de sustancias químicas', 'Lectura de fichas de datos de seguridad, almacenamiento, etiquetado y respuesta ante derrames.', 30000, 'GTQ', true)
ON CONFLICT DO NOTHING;

INSERT INTO app.lessons (id, course_id, title, sort_order, duration_seconds) VALUES
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Qué es la seguridad y salud ocupacional', 1, 720),
  ('b1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001', 'Marco legal y responsabilidades', 2, 960),
  ('b1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000002', 'Peligros físicos, químicos y biológicos', 1, 840),
  ('b1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000002', 'Matriz de valoración del riesgo', 2, 1140),
  ('b1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000003', 'Selección del EPP adecuado', 1, 660),
  ('b1000000-0000-4000-8000-000000000006', 'a1000000-0000-4000-8000-000000000003', 'Inspección, limpieza y reemplazo', 2, 780),
  ('b1000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000004', 'Valoración primaria del lesionado', 1, 900),
  ('b1000000-0000-4000-8000-000000000008', 'a1000000-0000-4000-8000-000000000004', 'Hemorragias, quemaduras y fracturas', 2, 1020),
  ('b1000000-0000-4000-8000-000000000009', 'a1000000-0000-4000-8000-000000000005', 'Ajuste del puesto de trabajo', 1, 720),
  ('b1000000-0000-4000-8000-000000000010', 'a1000000-0000-4000-8000-000000000005', 'Manipulación manual de cargas', 2, 840),
  ('b1000000-0000-4000-8000-000000000011', 'a1000000-0000-4000-8000-000000000006', 'Fichas de datos de seguridad', 1, 960),
  ('b1000000-0000-4000-8000-000000000012', 'a1000000-0000-4000-8000-000000000006', 'Almacenamiento y respuesta ante derrames', 2, 1080)
ON CONFLICT DO NOTHING;

INSERT INTO app.questions (id, lesson_id, prompt, options, correct_option_id, sort_order) VALUES
  ('c1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', '¿Cuál es el objetivo principal de la seguridad y salud ocupacional?', '[{"id":"o1","label":"Prevenir lesiones y enfermedades derivadas del trabajo"},{"id":"o2","label":"Reducir únicamente los costos de la empresa"},{"id":"o3","label":"Cumplir con un trámite anual"}]'::jsonb, 'o1', 1),
  ('c1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', '¿Qué elemento forma parte de la prevención de riesgos?', '[{"id":"o1","label":"Esperar a que ocurra el incidente"},{"id":"o2","label":"Identificar peligros antes de iniciar la tarea"},{"id":"o3","label":"Documentar solo al final del año"}]'::jsonb, 'o2', 2),
  ('c1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000002', '¿Quién debe reportar una condición insegura?', '[{"id":"o1","label":"Solo el encargado de seguridad"},{"id":"o2","label":"Solo el supervisor de turno"},{"id":"o3","label":"Cualquier persona que la detecte"}]'::jsonb, 'o3', 1),
  ('c1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000002', 'Ante un riesgo inminente, ¿cuál es la primera acción?', '[{"id":"o1","label":"Detener la tarea y avisar de inmediato"},{"id":"o2","label":"Continuar y reportar al final del turno"},{"id":"o3","label":"Anotarlo en la bitácora semanal"}]'::jsonb, 'o1', 2),
  ('c1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000003', '¿Cuál de estos es un peligro químico?', '[{"id":"o1","label":"Ruido continuo en planta"},{"id":"o2","label":"Vapores de solvente sin ventilación"},{"id":"o3","label":"Superficie irregular del piso"}]'::jsonb, 'o2', 1),
  ('c1000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000004', '¿Para qué sirve la matriz de valoración del riesgo?', '[{"id":"o1","label":"Para priorizar controles según probabilidad y consecuencia"},{"id":"o2","label":"Para registrar la asistencia del personal"},{"id":"o3","label":"Para calcular la nómina mensual"}]'::jsonb, 'o1', 1),
  ('c1000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000005', '¿Qué determina la elección del EPP?', '[{"id":"o1","label":"El color del uniforme"},{"id":"o2","label":"El riesgo específico de la tarea"},{"id":"o3","label":"La antigüedad del trabajador"}]'::jsonb, 'o2', 1),
  ('c1000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000006', '¿Cuándo se debe reemplazar un EPP?', '[{"id":"o1","label":"Cuando presente desgaste, daño o venza su vida útil"},{"id":"o2","label":"Cada cinco años sin excepción"},{"id":"o3","label":"Nunca, solo se limpia"}]'::jsonb, 'o1', 1),
  ('c1000000-0000-4000-8000-000000000009', 'b1000000-0000-4000-8000-000000000007', 'En la valoración primaria, ¿qué se verifica primero?', '[{"id":"o1","label":"El estado de consciencia y la vía aérea"},{"id":"o2","label":"El tipo de calzado"},{"id":"o3","label":"La antigüedad del botiquín"}]'::jsonb, 'o1', 1),
  ('c1000000-0000-4000-8000-000000000010', 'b1000000-0000-4000-8000-000000000008', 'Ante una hemorragia activa, ¿qué se hace primero?', '[{"id":"o1","label":"Aplicar presión directa sobre la herida"},{"id":"o2","label":"Administrar analgésicos de inmediato"},{"id":"o3","label":"Esperar a que llegue el supervisor"}]'::jsonb, 'o1', 1),
  ('c1000000-0000-4000-8000-000000000011', 'b1000000-0000-4000-8000-000000000009', '¿A qué altura debe quedar el borde superior de la pantalla?', '[{"id":"o1","label":"A la altura de los ojos o ligeramente debajo"},{"id":"o2","label":"Lo más alto posible"},{"id":"o3","label":"A la altura del pecho"}]'::jsonb, 'o1', 1),
  ('c1000000-0000-4000-8000-000000000012', 'b1000000-0000-4000-8000-000000000010', '¿Cuál es la forma correcta de levantar una carga?', '[{"id":"o1","label":"Con la espalda recta y flexionando las rodillas"},{"id":"o2","label":"Inclinando la espalda hacia adelante"},{"id":"o3","label":"Con un giro rápido del tronco"}]'::jsonb, 'o1', 1),
  ('c1000000-0000-4000-8000-000000000013', 'b1000000-0000-4000-8000-000000000011', '¿Dónde se consultan los peligros de una sustancia?', '[{"id":"o1","label":"En la ficha de datos de seguridad"},{"id":"o2","label":"En la etiqueta de precio"},{"id":"o3","label":"En el horario de turnos"}]'::jsonb, 'o1', 1),
  ('c1000000-0000-4000-8000-000000000014', 'b1000000-0000-4000-8000-000000000012', 'Ante un derrame químico, ¿qué corresponde hacer?', '[{"id":"o1","label":"Aislar el área, usar EPP y seguir la ficha de seguridad"},{"id":"o2","label":"Limpiar de inmediato sin protección"},{"id":"o3","label":"Diluir con agua sin consultar nada"}]'::jsonb, 'o1', 1)
ON CONFLICT DO NOTHING;

INSERT INTO app.enrollments (user_id, course_id, status)
SELECT u.id, c.id, 'active'
FROM auth."user" u CROSS JOIN app.courses c
WHERE c.published = true
ON CONFLICT (user_id, course_id) DO NOTHING;

INSERT INTO app.lesson_blocks (id, lesson_id, kind, position, payload) VALUES
  ('d1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'text', 1, '{"text":"La seguridad y salud ocupacional previene lesiones y enfermedades derivadas del trabajo. Antes de iniciar cualquier tarea, identifica los peligros del puesto."}'::jsonb),
  ('d1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'image', 2, '{"src":"/vitaris-mark.jpg","alt":"Marca Vitaris"}'::jsonb),
  ('d1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000001', 'interactive', 3, '{"type":"checklist","prompt":"Marca los pasos que corresponden a una jornada segura","items":[{"id":"i1","label":"Revisar el equipo de protección"},{"id":"i2","label":"Reportar condiciones inseguras"}]}'::jsonb),
  ('d1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000003', 'text', 1, '{"text":"Un peligro es toda fuente con potencial de causar daño. Clasifícalo en físico, químico, biológico o psicosocial."}'::jsonb)
ON CONFLICT DO NOTHING;

UPDATE app.courses SET certificate_price_cents = 12500 WHERE slug = 'fundamentos-sso';

COMMIT;
