## 1. Principios Básicos de Handlebars

* **Filosofía *Logic-Less*:** Restringe la plantilla a interpolación de variables, iteración declarativa y evaluación booleana simple. Impide ejecutar lógica imperativa en la vista, obligando a resolver reglas de negocio y transformaciones antes del renderizado.
* **Compilación en Dos Fases:** El motor analiza la plantilla hacia un AST y la compila en una función pura de JavaScript. En cada petición, solo ejecuta esa función en memoria con el contexto de datos recibido, evitando volver a analizar el archivo.
* **Ámbitos y Contexto:** Opera sobre un diccionario raíz. Al ingresar en bloques iterativos o condicionales, desplaza el puntero actual hacia el subobjeto correspondiente y permite navegar hacia niveles superiores mediante rutas relativas.
* **Escapado Contextual por Defecto:** Convierte automáticamente caracteres especiales de HTML en entidades seguras para bloquear ataques de inyección de scripts. La inserción sin escapado queda restringida exclusivamente a composiciones estructurales controladas por el servidor.

---

## 2. Integración Arquitectónica con Express

* **Patrón *Two-Step View*:** Divide el renderizado en dos etapas: primero transforma los datos del caso de uso en una vista específica (como un catálogo de servicios o reservas), y luego inyecta ese fragmento dentro de una plantilla estructural maestra (*Layout*) que centraliza cabeceras, estilos y scripts globales.
* **Carga Inicial (SSR) y Portabilidad:** Express entrega el documento HTML completo en la primera petición HTTP para optimizar tiempos de carga e indexación. Como las plantillas son declarativas y desacopladas del servidor, el mismo formato puede reutilizarse en el navegador para actualizaciones dinámicas posteriores.

---

## 3. Separación de Capas y Coexistencia

La regla de dependencia exige que las capas internas desconozcan si sus resultados se entregan como JSON en una API REST o como HTML en una vista de Handlebars. Ambos enrutadores convergen en exactamente los mismos servicios y capa de persistencia.

| Capa | Responsabilidad en Vistas | Restricción Estricta |
| --- | --- | --- |
| **Enrutador (*Router*)** | Mapear rutas HTTP hacia controladores y aplicar middlewares de validación o sesión | Prohibido contener lógica de negocio o invocar el motor de vistas directamente |
| **Controlador (*Controller*)** | Extraer parámetros, consultar servicios y armar el objeto de contexto (*ViewModel*) para renderizar | Prohibido filtrar datos manualmente, aplicar reglas de dominio o consultar la base de datos |
| **Servicio (*Service*)** | Ejecutar casos de uso, reglas de negocio y validaciones de dominio | Prohibido conocer objetos de petición/respuesta HTTP o nombres de plantillas |
| **Repositorio / DAO** | Abstraer consultas a la base de datos y devolver entidades limpias | Prohibido incluir formato visual, etiquetas HTML o clases CSS en los datos |

* **Contratos de Datos y Seguridad de Prototipos:** Los mapeadores de bases de datos devuelven objetos enriquecidos con métodos y propiedades heredadas. Por seguridad contra Prototype Pollution, Handlebars bloquea el acceso a propiedades de prototipo; el controlador o la capa de persistencia deben entregar objetos literales puros (DTOs).

---

## 4. Buenas Prácticas y Anti-Patterns

* **Helpers puros y deterministas:** Toda función auxiliar registrada para formatear fechas, monedas o estados debe depender únicamente de sus argumentos de entrada, sin mutar el contexto ni realizar consultas externas.
* **Modularidad con *Partials*:** Extraer bloques visuales repetitivos (tarjetas, filas o alertas) hacia fragmentos reutilizables para mantener consistencia y evitar duplicación entre vistas.
* **Caché de plantillas en producción:** Mantener las funciones compiladas en memoria durante el ciclo de vida del servidor para eliminar lecturas de disco en cada solicitud.
* **Anti-patterns a evitar:** Consultar la base de datos directamente desde el controlador de vistas (duplica reglas frente a la API), guardar HTML en la base de datos, y desactivar el escapado automático para datos ingresados por usuarios.


--- 
## DTOs
### 1. Concepto

Un **DTO (Data Transfer Object)** es un objeto literal plano —sin métodos ni lógica de negocio— diseñado exclusivamente para transportar datos estructurados a través de las fronteras entre capas de una aplicación o hacia clientes externos. Funciona como un contrato explícito que define qué propiedades entran o salen de un proceso y con qué formato.

---

### 2. Dónde se implementa en la arquitectura en capas

Los archivos de definición residen en su propia carpeta (`src/dtos/`) y se ejecutan en dos puntos frontera del flujo de datos:

| Dirección del flujo | Capa donde se aplica | Función exacta |
| --- | --- | --- |
| **Entrada (Input DTO)** | **Controller** (antes de invocar al `Service`) | Recibe el payload crudo de `req.body`, filtra únicamente los campos permitidos y normaliza sus tipos antes de ingresar a la lógica de negocio. |
| **Salida (Output DTO)** | **Repository** (al recibir datos del `DAO`) | Transforma los documentos crudos de la base de datos en objetos planos seguros antes de que suban al `Service`, las vistas **Handlebars**, la **API REST** y **Socket.io**. |

---

### 3. Por qué es importante

* **Compatibilidad y seguridad en Handlebars:** Los ODM como Mongoose devuelven instancias complejas con prototipos y métodos internos. Para prevenir vulnerabilidades de Prototype Pollution, Handlebars bloquea el acceso a propiedades heredadas; el DTO entrega objetos literales puros listos para renderizar sin fallos.
* **Protección de datos en entrada y salida:** En la entrada neutraliza ataques de Mass Assignment al descartar atributos inesperados; en la salida oculta metadatos internos como `__v`, contraseñas o campos sensibles.
* **Desacoplamiento entre capas:** Evita que la capa de negocio (`Service`) dependa de la estructura de HTTP (`req.body`) y que la vista dependa directamente del esquema interno de la base de datos.
* **Contrato único entre canales:** Garantiza que los endpoints JSON de la API REST, las plantillas SSR de Handlebars y los eventos en tiempo real de Socket.io consuman exactamente la misma estructura de datos predecible.
