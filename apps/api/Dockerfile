# Build da API em duas etapas: o Maven só existe na imagem de build; a final leva apenas o JRE e o jar.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B -DskipTests package && cp target/*.jar app.jar

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/* \
    && groupadd --system nexo && useradd --system --gid nexo --home /app nexo \
    && mkdir -p /app/storage && chown -R nexo:nexo /app
COPY --from=build --chown=nexo:nexo /build/app.jar app.jar
USER nexo
# Memória pensada para caber em 512 MB (Render grátis): heap 300 MB + metaspace, threads e code cache.
# Em máquina maior, sobrescreva JAVA_TOOL_OPTIONS (ex.: -XX:MaxRAMPercentage=75).
ENV STORAGE_ROOT=/app/storage \
    JAVA_TOOL_OPTIONS="-Xmx300m -Xss512k -XX:MaxMetaspaceSize=160m -XX:ReservedCodeCacheSize=48m -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=180s --retries=3 \
    CMD curl -fsS http://localhost:8080/api/saude || exit 1
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
