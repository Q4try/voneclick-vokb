# =============================================================================
# Веб-приложение «В один клик» (УЗ «ВОКБ») — Multi-stage production Dockerfile
# Включает: React 19 + ASP.NET Core 10 + LibreOffice (экспорт PDF/A-2b) + шрифты
# =============================================================================

# --- Stage 1: Build React + TypeScript + Tailwind SPA ---
FROM node:22-slim AS frontend-build
WORKDIR /src/frontend
COPY src/frontend/package.json src/frontend/package-lock.json ./
RUN npm ci
COPY src/frontend/ ./
RUN npm run build

# --- Stage 2: Build & publish ASP.NET Core 10 backend ---
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend-build
WORKDIR /src/backend
COPY src/backend/VOneClick.Api.csproj ./
RUN dotnet restore
COPY src/backend/ ./
# Скопировать собранный SPA в wwwroot бэкенда
COPY --from=frontend-build /src/backend/wwwroot ./wwwroot
RUN dotnet publish VOneClick.Api.csproj -c Release -o /out --no-restore

# --- Stage 3: Runtime image with LibreOffice Writer & Cyrillic serif fonts ---
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# Устанавливаем LibreOffice Writer (без GUI) для конвертации DOCX -> PDF/A-2b
# и метрически совместимые с Times New Roman кириллические шрифты (Liberation Serif)
RUN apt-get update && apt-get install -y --no-install-recommends \
      libreoffice-writer-nogui \
      libreoffice-l10n-ru \
      fonts-liberation \
      fonts-dejavu-core \
      fontconfig \
      locales \
    && sed -i '/ru_RU.UTF-8/s/^# //g' /etc/locale.gen \
    && locale-gen \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/*

ENV LANG=ru_RU.UTF-8 \
    LC_ALL=ru_RU.UTF-8 \
    HOME=/tmp \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_GCHeapHardLimit=0x10000000 \
    PORT=8080 \
    Storage__RootPath=/app/storage \
    Storage__LibreOfficePath=/usr/bin/soffice

COPY --from=backend-build /out ./
RUN mkdir -p /app/storage/documents /app/storage/branding /app/storage/tmp /app/storage/lo_profiles

EXPOSE 8080

ENTRYPOINT ["dotnet", "VOneClick.Api.dll"]
