FROM eclipse-temurin:21-jdk-jammy AS backend
WORKDIR /build
COPY backend/mvnw backend/pom.xml ./
COPY backend/.mvn/wrapper/maven-wrapper.properties .mvn/wrapper/
COPY backend/src/main/ src/main/
RUN chmod +x mvnw && ./mvnw -B -ntp -Dmaven.test.skip=true package && mv target/classfix-backend-*.jar /app.jar

FROM node:24-bookworm-slim AS frontend
WORKDIR /build
ENV NEXT_TELEMETRY_DISABLED=1 CLASSFIX_API_ORIGIN=http://127.0.0.1:18080
COPY frontend/package*.json ./
# Yarn Classic is bundled with Node 24. The repository locks dependencies with npm.
RUN yarn --version && npm ci --include=dev --no-audit --no-fund
COPY frontend/next.config.ts frontend/tsconfig.json frontend/postcss.config.mjs ./
COPY frontend/scripts/local-wifi-address.mjs scripts/
COPY frontend/src/ src/
COPY frontend/public/ public/
ARG CLASSFIX_FRONTEND_URL
RUN NEXT_PUBLIC_SITE_URL="${CLASSFIX_FRONTEND_URL:?Set CLASSFIX_FRONTEND_URL to the public HTTPS origin}" npm run build

FROM eclipse-temurin:21-jre-jammy AS jre
FROM node:24-bookworm-slim
ENV JAVA_HOME=/opt/java/openjdk
ENV PATH="${JAVA_HOME}/bin:${PATH}" NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
    CLASSFIX_API_ORIGIN=http://127.0.0.1:18080 CLASSFIX_RENDER=true \
    MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2
COPY --from=jre /opt/java/openjdk /opt/java/openjdk
RUN java -version && node --version
WORKDIR /app
COPY --from=backend /app.jar ./
COPY --from=frontend /build/.next/standalone/ ./
COPY --from=frontend /build/.next/static/ .next/static/
COPY --from=frontend /build/public/ public/
COPY docker-entrypoint.sh ./
RUN mkdir -p .next/cache && chown -R node:node .next/cache
USER node
EXPOSE 10000
ENTRYPOINT ["/bin/bash", "docker-entrypoint.sh"]
