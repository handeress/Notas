# Notas — Android + PC

Aplicación de notas personales con búsqueda, carpetas, etiquetas, guardado automático y soporte sin conexión.

## Versión 1.1.0
- Tema **claro**, **oscuro** o **seguir el sistema**, en Menú → Configuración → Tema.
- Nuevos iconos del lanzador y de los accesos rápidos (Nueva nota, Mis notas, Buscar notas).
- Widget grande, ajustable y desplazable: lista de notas recientes, hasta **dos líneas por nota**, sin rutas de carpetas.
- Importa .enex, .txt, .md, .html y copias NotasBackupV1 (.json).
- Sincronización opcional PC/móvil mediante Supabase y RLS de acceso por usuario.

## Migración OneNote

El archivo .onepkg es un contenedor CAB de OneNote. No lo abras directamente desde la app; conviértelo a JSON en un entorno de escritorio.

```sh
pip install onenote-tool markdownify
python tools/migrar_onenote_a_notas.py "Mi bloc.onepkg" -o MisNotas.json
```

El script trabaja localmente, no sube archivos a servicios externos. **La conversión es aproximada**: revisar texto, títulos, imágenes y adjuntos. Conservar siempre el .onepkg original.

## APK y firma

GitHub Actions genera un APK release **sin firma privada**. Se firma fuera del repositorio con la misma clave permanente. El paquete final se puede actualizar sin desinstalar mientras coincidan el applicationId y la firma, y aumente versionCode.

**No subir archivos .jks, contraseñas, OneNote, ENEX ni notas privadas al repositorio público.**

El propietario debe guardar una copia segura de la clave de firma; si se pierde, Android rechazará futuras actualizaciones como conflicto de paquetes.
