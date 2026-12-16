FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app

COPY gradlew .
COPY settings.gradle .
COPY gradle/ gradle/.
COPY shared/ shared/.
COPY backend/ backend/.
COPY desktop/build.gradle desktop/.

RUN ./gradlew :backend:bootJar

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app/backend
COPY --from=build /app/backend/build/libs/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
