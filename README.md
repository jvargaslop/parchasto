# Parchasto · La agenda de Pasto
Sitio estático (sin build) en Cloudflare Workers + Supabase.

- `public/`: lo que se publica (sitio y `/admin`).
- `supabase/schema.sql`: base de datos completa para un proyecto nuevo. `migracion-flyers.sql` solo agrega los flyers a una base anterior.
- `wrangler.jsonc`: configuración de Cloudflare. Comando de despliegue: `npx wrangler deploy`.

Cada evento tiene su enlace: `/?evento=ID`.

## Administrador
En Supabase, *Authentication > Users*, crea el usuario con el correo definido en `is_admin()` y desactiva "Allow new users to sign up".

Cualquiera puede subir flyers (máx. 3 MB) porque las propuestas no piden cuenta. Revisa el bucket `flyers` de vez en cuando.
