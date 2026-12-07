# Consultar Notas desde ChatGPT

## Arquitectura

- La app Android/PC mantiene una copia local en IndexedDB.
- Cuando el usuario inicia sesión, `syncNotes()` sincroniza la tabla privada `public.notes` en el proyecto Supabase conectado.
- La integración Supabase de ChatGPT (conectada por el propietario del proyecto) permite consultar y modificar notas desde esta conversación.
- Las notas **no** se agregan al repositorio público. No almacenar tokens privados, contraseñas ni claves de firma en GitHub.

## Primer uso en el celular

1. Abrir **Notas → ☰ → Configuración**.
2. Revisar que la URL del proyecto y la clave *publicable* estén ya rellenadas.
3. Iniciar sesión con la cuenta personal usada en el proyecto (o crear una y verificar el correo).
4. Pulsar **Sincronizar ahora**. Con 100 notas importadas, confirmar que la app informa `Sincronizadas 100 notas`.
5. En ChatGPT, pedir: **Comprueba cuántas notas tengo sincronizadas**.

La sesión y las notas locales son del usuario. No compartir la contraseña ni el token de acceso con ChatGPT.

## Qué puede hacer ChatGPT

Con la conexión Supabase del propietario:
- Encontrar notas por palabras, carpetas, etiquetas y fechas.
- Leer el texto completo de las notas relevantes y elaborar respuestas con su procedencia.
- Crear y editar notas por instrucción explícita del usuario.
- Consultar `public.note_revisions` para recuperar versiones previas.
- No modificar o eliminar en masa sin revisión y confirmación.

### Seguridad de las consultas

El conector Supabase de administración puede tener permisos superiores a las políticas RLS de los clientes. **Todas las consultas de notas desde ChatGPT deben incluir un filtro explícito de `owner_id` correspondiente a la cuenta verificada**. No suponer un usuario si el proyecto tiene varias cuentas; emparejarlo o confirmarlo primero.

El buscador `public.search_my_notes(p_query, p_limit)` funciona en el contexto de una sesión **authenticated**, aplica RLS y nunca concede acceso anónimo. Al ejecutarse una consulta administrativa sin JWT del usuario, `auth.uid()` no identifica al usuario final: no utilizar esa función sin contexto de sesión como prueba de acceso.

## Cambios de datos

- La app resuelve conflictos de sincronización usando `updated_at`: gana la versión más reciente.
- La base registra automáticamente el estado anterior en `note_revisions` antes de cada actualización significativa o eliminación en la nube.
- Si se edita a la vez desde Android y ChatGPT, primero sincronizar y revisar los cambios de ambos lados.
- Guardar una copia JSON antes de operaciones extensas.

## Alcance de búsqueda

El índice usa búsqueda de texto completo PostgreSQL con configuración `spanish`, sobre título, carpeta y contenido. Las etiquetas también se comprueban en búsqueda simple. Esto cubre flexiones y coincidencias de palabras; no equivale todavía a búsqueda semántica mediante embeddings.

## Base de datos

La migración `sql/notes_chatgpt_search.sql` se aplicó en Supabase. Los mecanismos añadidos son:
- `public.notes.search_document` e índice GIN.
- `public.search_my_notes(text, integer)` con `SECURITY INVOKER`.
- `public.note_revisions` (RLS, lectura por propietario).
- Trigger `notes_capture_revision` sobre `public.notes`.

Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
Búsqueda: https://supabase.com/docs/guides/database/full-text-search
