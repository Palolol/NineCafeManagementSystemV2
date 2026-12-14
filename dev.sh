#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
export PATH="$PATH:$HOME/.dotnet/tools"
trap 'kill 0' INT TERM EXIT

# Build once sequentially so NineCafeApi and ai_expert_system do not lock obj/rpswa.dswa.cache.json in parallel
dotnet build ai_expert_system/NineCafe.ExpertSystem.csproj

# Ensure SQL Server NineCafeDb exists and all EF Core migrations are applied before seeding
if dotnet ef --version >/dev/null 2>&1; then
  echo "Applying EF Core migrations to NineCafeDb..."
  for attempt in 1 2 3 4 5; do
    if (cd NineCafeApi/NineCafeApi && dotnet ef database update --no-build); then
      break
    fi
    if [ "$attempt" -eq 5 ]; then
      echo "ERROR: Failed to apply EF Core migrations after 5 attempts. Check SQL Server (db:1433) and ConnectionStrings__DefaultConnection."
      exit 1
    fi
    echo "Database not ready yet (attempt $attempt/5); retrying in 3s..."
    sleep 3
  done
else
  echo "[dev.sh] Warning: dotnet-ef not found; skipping automatic migrations."
fi

(cd NineCafeApi/NineCafeApi && ASPNETCORE_ENVIRONMENT=Development \
  dotnet run --no-build --no-launch-profile --urls "http://0.0.0.0:5256") &

(ASPNETCORE_ENVIRONMENT=Development \
  dotnet run --no-build --project ai_expert_system/NineCafe.ExpertSystem.csproj -- serve --urls "http://0.0.0.0:8000") &

(cd Frontend && npm run dev) &

wait
