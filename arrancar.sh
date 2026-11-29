#!/usr/bin/env bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "Falta Node.js."
  echo "Instálalo desde https://nodejs.org (el botón LTS) y vuelve a ejecutar este archivo."
  echo ""
  exit 1
fi
if [ ! -f .env ]; then
  cp .env.example .env
fi
echo ""
echo "Preparando la oficina. La primera vez puede tardar unos minutos..."
echo ""
npm install || exit 1
npx prisma db push || exit 1
npm run db:seed || exit 1
(sleep 5 && (command -v open >/dev/null && open http://localhost:3000 || command -v xdg-open >/dev/null && xdg-open http://localhost:3000)) >/dev/null 2>&1 &
echo ""
echo "Cuando se abra el navegador, entra con:"
echo "  admin@visionaryelite.com"
echo "  Admin1234!"
echo ""
echo "Para apagar la oficina, pulsa Ctrl+C en esta ventana."
echo ""
npm run dev
