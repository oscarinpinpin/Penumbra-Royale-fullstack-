# Etapa 1: compilación con Maven (Java 21)
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline || true
COPY src ./src
RUN mvn -q -B -DskipTests package

# Etapa 2: runtime ligero (solo JRE)
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/game-service-1.0.0.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
