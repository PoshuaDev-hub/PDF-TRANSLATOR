# PDF Traductor 📄✨

Una aplicación web moderna y profesional para traducir documentos PDF completos mientras preserva su diseño gráfico, formato, colores y la ubicación de las imágenes. Ya no tendrás páginas web truncadas ni pérdida de configuración visual.

## 🌟 Características Principales
* **Mantenimiento del Formato (Layout):** El sistema escanea las coordenadas nativas del PDF y escribe la traducción respetando los márgenes, colores y posiciones.
* **Inteligencia en Envolvimiento (Text Wrap):** Si un texto traducido es más largo nativamente que en el idioma original (por ejemplo, del inglés al español), el sistema reduce dinámicamente el tamaño de la fuente para que quepa y, si es necesario, permite el salto de línea inteligente en cascada hacia abajo para no desordenar el documento base.
* **Interfaz de Usuario (UX/UI) Glassmorphism:** Diseñado con CSS Vanilla en React, utilizando paneles translúcidos, animaciones suaves al subir o al procesar un archivo y una paleta moderna.
* **Tracking del Tiempo Real:** El backend reporta segundo a segundo la traducción de la aplicación, calculando en React cuánto tiempo estimado falta (ETA) mediante una barra de progreso.
* **Mecanismos Anti-Bloqueos (Anti-IP Bans):** Por defecto, la traducción se hace mediante `deep-translator` (Google Translate de uso libre). Para prevenir que Google bloquee nuestra IP por *rate-limiting*, hemos programado retrasos milimétricos preventivos por cada párrafo detectado.
* **Mobile Ready:** Diseño 100% receptivo y compatible con gestos de celulares.

## 🚀 Arquitectura (Monorepo)
El proyecto contiene los dos lados del software en una misma carpeta general:

1. **/frontend (Vite + React)**
    * Encargado de mostrar y manejar los archivos.
    * Conectado por Variables de Entorno (`.env`) al servidor para funcionar de inmediato tanto en Desarrollo (Localhost) como en Producción (Render, Vercel).
2. **/backend (Python + FastAPI)**
    * Expone servicios web en segundo plano y maneja los hilos (Threads) para no colapsar la respuesta de la web principal.
    * Utiliza *PyMuPDF* (`fitz`) como el motor central que destripa y modifica las cajas geométricas (Bounding Boxes) de los PDFs.

## 🛠️ Cómo Inicializar la Aplicación Localmente

### Requisitos Mínimos
* **NPM / Node.js**
* **Python 3.10+**

### Paso 1: Instalaciones iniciales
1. Abre tu terminal en la carpeta principal.
2. Instala el orquestador principal: `npm install`
3. Ve a tu Backend y crea un entorno virtual (muy recomendado para no manchar tu sistema principal):
    ```bash
    cd backend
    python -m venv venv
    venv\Scripts\activate      # Si usas Windows
    pip install -r requirements.txt
    cd ..
    ```
4. Navega a tu Frontend e instala librerías de React:
    ```bash
    cd frontend
    npm install
    cd ..
    ```

### Paso 2: Levantar el programa entero con 1 solo Click
Mágicamente, desde la **carpeta principal** (`raíz /`), solo tienes que ejecutar:
```bash
npm run dev
```
Eso hará que el servidor de *Python (puerto 8000)* y el visualizador de *React (puerto 5173)* comiencen al unísono en terminales escondidas.

¡Ve a http://localhost:5173 y comienza a traducir gratuitamente tus PDFs pesados!

## 🔐 Preparación para Subir a Producción (Deployment)
Este código está sanitizado y limpio para subirse a cualquier plataforma de nube:
- Puedes subir el **backend** a **Render.com** enlazando el `requirements.txt`.
- Puedes subir el **frontend** a **Vercel** diciéndole que su `"Root directory"` está en `/frontend`. Acuérdate de inyectar en ajustes de Vercel la variable `VITE_API_URL` con el enlace web de tu Render.
