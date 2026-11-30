# CEMEX GDL · Rutinas de Mantenimiento Autónomo

| Carpeta / archivo | Qué es |
|---|---|
| `public/index.html` | Rutinas (la página principal, en `https://….netlify.app/`) |
| `public/rol/index.html` | Rol de Turnos (en `https://….netlify.app/rol/`) |
| `public/formatos/` | Las hojas de las rutinas (PDF por área) que se usan para generar el PDF del día |
| `netlify/functions/datos.mjs` | El "servidor": guarda el registro, el rol y la configuración para que todos vean lo mismo |
| `netlify.toml`, `package.json` | Configuración para Netlify (no hace falta tocarlos) |

## Subirla a Netlify (una sola vez)

Netlify Drop (arrastrar la carpeta) no corre el servidor de datos, así que se sube desde GitHub.

1. En GitHub, crea un repositorio **privado** (por ejemplo `cemex-gdl-rutinas`).
2. En el repositorio: **Add file › Upload files** y arrastra todo lo que viene dentro de esta carpeta (`public`, `netlify`, `netlify.toml`, `package.json`, `LEEME.md`). **Commit changes**.
3. En Netlify: **Add new project › Import an existing project › GitHub** y elige el repositorio. Deja la configuración como aparece y da **Deploy**.
4. En el proyecto de Netlify: **Project configuration › Environment variables › Add a variable**.
   - Key: `CLAVE`
   - Value: la clave que quieras usar para entrar (por ejemplo una frase que solo sepa el equipo).
5. **Deploys › Trigger deploy › Deploy project** para que tome la clave.
6. Abre la dirección del sitio (`https://….netlify.app`), escribe la clave y listo. Cada navegador la pide una sola vez.

Para cambiar el nombre de la dirección: **Project configuration › Change project name**.

## Cómo se comparten los datos

- Las dos páginas usan la misma clave: se escribe una sola vez por navegador.
- Rol de Turnos: lo cargado del Excel, los cambios, la aprobación, el tiempo extra y el envío a TimeBlock de cada semana. La primera vez que se abre en un navegador que ya tenía semanas guardadas, las sube solas.

- Todo lo que se registra (rutinas hechas, rol cargado, reportes de Dynamix, pausas y personal que no hace rutinas) se guarda en Netlify y lo ve cualquiera que abra la página con la clave.
- Las otras pantallas abiertas se actualizan solas cada 20 segundos y al volver a la pestaña.

## Hacer cambios después

Edita el archivo en GitHub (o súbelo de nuevo con **Upload files**) y Netlify vuelve a publicar solo en uno o dos minutos. Los datos guardados no se pierden al volver a publicar.
