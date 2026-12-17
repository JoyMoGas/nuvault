.PHONY: server android emulator show-emulator

server:
	cmd /c "nvm use 22" && pnpm expo start -c

emulator:
	powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-emulator.ps1

android:
	powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-emulator.ps1 && cmd /c "nvm use 22" && pnpm expo start --go --android -c

show-emulator:
	powershell -NoProfile -ExecutionPolicy Bypass -File scripts/show-emulator.ps1
