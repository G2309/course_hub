export const displayNamePattern = /^[\p{L}\p{M} .'-]+$/u;
export const displayNameMaxLength = 120;

// Normaliza el nombre que aparecerá en el certificado: recorta, colapsa espacios y rechaza lo que no es texto de persona.
// "  Ada   Lovelace  " -> "Ada Lovelace"
// "María José O'Neill" -> "María José O'Neill"
// "a" -> lanza Error("Invalid display name")
// "<script>alert(1)</script>" -> lanza Error("Invalid display name")
// Casos borde: "", null, 42, "A".repeat(121) y cadenas con saltos de línea lanzan; el resultado siempre tiene entre 2 y 120 caracteres.
// Reutiliza displayNamePattern y displayNameMaxLength; el handler PATCH /api/me/name convierte el error en httpError(400, "Invalid display name").
export function normalizeDisplayName(value: unknown): string {
  if (typeof value !== "string" || /[^\S ]/u.test(value)) throw new Error("Invalid display name");
  const name = value.trim().replace(/ +/gu, " ");
  if (name.length < 2 || name.length > displayNameMaxLength || !displayNamePattern.test(name)) {
    throw new Error("Invalid display name");
  }
  return name;
}
