# AhorraSuper 🛒 - Comparador de Precios (Mercadona vs Hiperber)

Aplicación web moderna y reactiva diseñada para comparar precios de productos de alimentación en tiempo real entre dos de los principales supermercados españoles: **Mercadona** e **Hiperber**. 

La aplicación ayuda a los usuarios a optimizar su lista de la compra calculando automáticamente el supermercado más económico según su cesta actual, y mostrando el ahorro en euros.

---

## Características Principales

*   **Una sola búsqueda en las dos tiendas**, con los precios de Mercadona del código postal 03203 (Elche).
*   **Resultados precisos:** separa lo que se busca de lo que solo lo menciona, corrige erratas y permite filtrar por tipo (entera, sin lactosa, virgen extra...).
*   **Comparación por kilo, litro, docena, unidad o lavado.** Los precios marcados con `≈` se calculan a partir del tamaño escrito en el nombre.
*   **Lista de la compra comparada:** repartida entre las dos tiendas, todo en Mercadona o todo en Hiperber. Empareja cada producto con su equivalente, que se puede cambiar a mano.
*   **Pensada para el móvil**, instalable, con modo claro y oscuro. En ordenador la lista queda siempre a la vista.
*   **Favoritos en la portada:** con la estrella, un producto se queda en la página principal con su precio actual y avisa con una notificación si baja. Una tarea diaria (`api/revisar.js`) compara los precios. Los avisos necesitan una base de datos Upstash Redis conectada al proyecto de Vercel; las claves de notificación se crean solas.
*   **Avisa si una tienda no responde**, en lugar de mostrar que no hay resultados.

La lógica de búsqueda está en `src/lib/busqueda.js` y se prueba con `npm test`.

---

## Tecnologías Utilizadas

*   **Frontend:** React (JavaScript, JSX).
*   **Compilador & Bundler:** Vite.
*   **Estilos:** CSS3 Nativo con variables CSS dinámicas para el sistema de temas.
*   **Iconos:** Lucide React.
*   **Backend (Proxy):** Vercel Serverless Functions (Node.js) para la gestión segura de cabeceras y evitar problemas de CORS con las APIs de Mercadona e Hiperber.
*   **APIs Utilizadas:**
    *   **Mercadona:** Indexación pública de Algolia y endpoints internos de actualización de código postal.
    *   **Hiperber:** API oficial del catálogo digital con normalización de formatos de empaquetado (kg, litros, unidades).

---

## Instalación y Desarrollo Local

### Requisitos Previos
*   Tener instalado **Node.js** (versión 18 o superior recomendada).
*   Un gestor de paquetes como **npm** (incluido con Node).

### Pasos
1.  **Clona este repositorio o descarga los archivos:**
    ```bash
    git clone https://github.com/gromerocode/Comparador-Mercadona-Hiperber.git
    cd Comparador-Mercadona-Hiperber
    ```

2.  **Instala las dependencias del proyecto:**
    ```bash
    npm install
    ```

3.  **Inicia el servidor de desarrollo local:**
    ```bash
    npm run dev
    ```
    *Abre tu navegador en `http://localhost:5173` para ver la aplicación en ejecución.*

4.  **Genera la compilación para producción:**
    ```bash
    npm run build
    ```
    *Este comando optimiza el código y genera los archivos finales en la carpeta `dist/`.*

---

## Despliegue en Producción (Vercel)


El proyecto está preparado de forma nativa para ser desplegado en **Vercel** en un solo clic.

1.  Vincula este proyecto a tu cuenta de GitHub.
2.  Importa el repositorio desde el panel de control de Vercel.
3.  Vercel detectará la configuración de **Vite** de forma automática.
4.  Haz clic en **Deploy**. 

*El archivo `vercel.json` configurará el proxy de redirección `/api/mercadona` automáticamente como una Serverless Function para evitar bloqueos por CORS al cambiar de código postal.*

---

## 📄 Licencia

Este proyecto es de código abierto. Puedes utilizarlo, modificarlo y distribuirlo libremente.
