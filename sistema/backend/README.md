# Folatokfe Backend

Backend Java para Tomcat 9 y MySQL 8. El proyecto genera `FolatokfeBackend.war`, que corresponde al contexto usado por el frontend.

## Requisitos

- JDK 8 o superior
- Maven 3.8 o superior
- Tomcat 9 (el servlet usa `javax.servlet`)
- MySQL 8

## Preparar la base de datos

Ejecuta `database/schema.sql` en MySQL. El script crea `folatokfe_db` y la tabla `movimientos` con datos de prueba.

## Configurar y desplegar

Desde la carpeta `backend`, genera el WAR:

```powershell
mvn clean package
```

Configura las variables antes de iniciar Tomcat. Los valores locales predeterminados son URL `jdbc:mysql://localhost:3306/folatokfe_db`, usuario `root` y contraseña vacía.

```powershell
$env:FOLATOKFE_DB_URL = 'jdbc:mysql://localhost:3306/folatokfe_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
$env:FOLATOKFE_DB_USER = 'root'
$env:FOLATOKFE_DB_PASSWORD = 'tu-clave'
```

Copia `target/FolatokfeBackend.war` a `tomcat/webapps` e inicia Tomcat. La API queda disponible en:

- `GET http://localhost:8080/FolatokfeBackend/api/movimientos`
- `POST http://localhost:8080/FolatokfeBackend/api/movimientos`

El frontend ya apunta a esa URL. Sirve `sistemahtml.html` desde Live Server; no lo abras con `file://`.
