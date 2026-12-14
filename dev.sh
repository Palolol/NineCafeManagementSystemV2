#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
trap 'kill 0' INT TERM EXIT

# Build once sequentially so NineCafeApi and ai_expert_system do not lock obj/rpswa.dswa.cache.json in parallel
dotnet build ai_expert_system/NineCafe.ExpertSystem.csproj

(cd NineCafeApi/NineCafeApi && ASPNETCORE_ENVIRONMENT=Development \
  dotnet run --no-build --no-launch-profile --urls "http://0.0.0.0:5256") &

(ASPNETCORE_ENVIRONMENT=Development \
  dotnet run --no-build --project ai_expert_system/NineCafe.ExpertSystem.csproj -- serve --urls "http://0.0.0.0:8000") &

(cd Frontend && npm run dev) &

wait
