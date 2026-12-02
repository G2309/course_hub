# DESIGN.md — Estilo LinkedIn Learning con marca Vitaris

## 1. Filosofía visual

- **Estética base:** interfaz limpia, corporativa y educativa, pensada para lectura prolongada, reproducción de video y seguimiento de progreso estructurado.
- **Jerarquía de superficies:** fondo cálido neutro de bajo contraste, tarjetas blancas elevadas y bordes finos de 1px para separar módulos sin ruido visual.
- **Densidad:** densidad de información media-alta, equilibrada con padding interno generoso de 16px a 24px y alineación estricta a rejilla.

---

## 2. Paleta y tokens

La estructura visual sigue a LinkedIn Learning, pero los colores son los de Vitaris tomados de la guía de marca. Los valores de marca se leen desde `config/branding.json`, así que cambiar ese archivo cambia la apariencia sin tocar código.

### Superficies y fondos

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `canvas` | `#F7F5EF` Papel | Fondo cálido de página |
| `surface` | `#FFFFFF` | Tarjetas, paneles de curso y syllabus |
| `surface-hover` | `#EEF3F7` Azul claro | Hover de listas, pills secundarias y fondos fríos |
| `surface-accent` | `#E8F5EE` Verde claro | Lección activa, chips seleccionados y fondos suaves |
| `video-backdrop` | `#000000` | Contenedor oscuro del reproductor a 16:9 |

### Marca y acentos

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `brand-primary` | `#0B345A` Navy | CTA principales, tabs activas, barras de progreso y enlaces |
| `brand-primary-hover` | `#072440` Navy profundo | Hover y pressed de botones primarios |
| `brand-secondary` | `#17A59C` Teal | Acento secundario |
| `brand-accent` | `#2CA563` Verde | Acento de marca |
| `brand-text` | `#0E7C75` Teal texto | Texto teal legible sobre fondos claros |
| `brand-gold` | `#C8960C` Dorado | Detalles y destacados |
| `gold-text` | `#8A6606` Dorado texto | Texto de insignias de certificación |
| `gold-surface` | `#F6EBCB` Dorado claro | Fondo de insignias de certificación |

### Texto y bordes

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `text-primary` | `#16212E` Slate | Títulos y cuerpo principal |
| `text-secondary` | `#4F5E6D` Gris | Nombres de instructor, duración y subtítulos |
| `text-muted` | `rgba(22, 33, 46, 0.40)` | Timestamps e ítems bloqueados |
| `border` | `#E1E7EC` Borde | Contornos de tarjetas y divisores de sección |
| `success` | `#1E7D47` Verde acción | Checkmarks de lección completada y cuestionario aprobado |
| `error` | `#CC1016` | Errores de validación y cuestionario fallido |

El rojo de error se conserva neutro porque la guía de Vitaris no define token de error.

---

## 3. Tipografía

- **Pila de fuentes:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif`
- **Monoespacio para cursos técnicos:** `"JetBrains Mono", "SFMono-Regular", Consolas, monospace`

| Rol | Tamaño | Peso | Interlineado | Tracking |
| :--- | :--- | :--- | :--- | :--- |
| Título de curso o página (H1) | `24px` `1.5rem` | `600` SemiBold | `1.25` | `-0.01em` |
| Encabezado de sección (H2) | `20px` `1.25rem` | `600` SemiBold | `1.3` | `0` |
| Título de tarjeta o módulo (H3) | `16px` `1rem` | `600` SemiBold | `1.4` | `0` |
| Cuerpo y texto de lección | `14px` `0.875rem` | `400` Regular | `1.5` | `0` |
| Metadatos y captions | `12px` `0.75rem` | `400` / `600` | `1.4` | `0.01em` |

---

## 4. Layout y espaciado

- **Rejilla base:** unidad espacial de `8px` (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`).
- **Ancho máximo de contenedor:** `1128px` centrado con márgenes horizontales de `24px` en escritorio.
- **Layout dividido del reproductor de curso:**
  - **Barra lateral izquierda (syllabus / contenidos):** ancho fijo de `320px` a `360px` en escritorio, drawer colapsable en tablet y móvil.
  - **Escenario principal (video + tabs):** ancho fluido `1fr`, con reproductor `16:9` arriba y contenido con tabs (`Overview`, `Q&A`, `Notes`, `Transcript`) abajo.
- **Rejilla de tarjetas (catálogo de cursos):** `repeat(auto-fill, minmax(260px, 1fr))` con gap de `16px`.

---

## 5. Especificación de componentes

### Tarjetas

- **Fondo:** `#FFFFFF`
- **Borde:** `1px solid #E1E7EC`
- **Radio:** `8px`
- **Sombra:** ninguna en reposo, `0 4px 12px rgba(7, 36, 64, 0.08)` en hover de tarjeta clicable.
- **Miniatura de curso:** proporción `16:9` arriba de la tarjeta, con pill oscuro abajo a la derecha (`rgba(7, 36, 64, 0.75)`, texto `#FFFFFF`, `11px`) mostrando duración total, por ejemplo `1h 42m`.

### Botones

- **Botón primario (relleno):**
  - Fondo: `#0B345A`, hover `#072440`
  - Texto: `#FFFFFF`, `14px` a `16px`, `font-weight: 600`
  - Forma: pill (`border-radius: 9999px`)
  - Padding: `6px 16px` compacto o `10px 24px` por defecto
- **Botón secundario (contorno):**
  - Fondo: `transparent`, hover `rgba(11, 52, 90, 0.1)`
  - Borde: `1px solid #0B345A`, hover `2px solid #0B345A` inset
  - Texto: `#0B345A`, `font-weight: 600`
  - Forma: pill (`border-radius: 9999px`)

### Navegación e indicadores de progreso

- **Barra global superior:** altura `52px`, fondo `#FFFFFF`, borde inferior `1px solid #E1E7EC`, posición sticky.
- **Tabs horizontales:** altura `48px`, texto `14px` SemiBold. Tab activa usa texto `#0B345A` o `#1E7D47` con indicador inferior de `2px` sólido.
- **Barra de progreso:** altura `4px`, `border-radius: 2px`, pista `#E1E7EC`, relleno `#0B345A` o `#1E7D47` al 100 por ciento de completado.
- **Ítem de lección en syllabus:**
  - Padding: `12px 16px`
  - Estado activo: fondo `#E8F5EE` con borde izquierdo `4px solid #0B345A`.
  - Icono inicial: círculo de `20px` con checkmark `#1E7D47` si está completada, círculo outline si está pendiente, icono de play si está activa.

---

## 6. Interacción y accesibilidad

- **Focus:** outline visible `2px solid #0B345A` con offset de `2px` en todos los controles navegables por teclado.
- **Transiciones:** rápidas y sutiles, `150ms cubic-bezier(0.4, 0, 0.2, 1)` para hover de fondos, bordes y expansión de acordeones.
- **Contraste:** todos los tokens de texto mantienen contraste WCAG AA, `>= 4.5:1` para cuerpo, `>= 3:1` para encabezados grandes e iconos de UI.
