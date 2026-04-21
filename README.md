# DD Engine — MVP

Motor de due diligence automatizado con IA. React + Flask + Claude.

## Estructura del proyecto

```
ddengine/
├── backend/
│   └── app.py          ← API Flask (auth, análisis, export PDF)
└── frontend/
    ├── src/
    │   ├── pages/      ← Login, Register, Dashboard, Analysis
    │   ├── components/ ← Navbar, FlagCard
    │   ├── context/    ← AuthContext (JWT)
    │   └── App.jsx     ← Router
    ├── package.json
    └── vite.config.js
```

## Setup en 5 minutos

### Backend

```bash
cd backend

pip install flask flask-sqlalchemy flask-jwt-extended flask-cors bcrypt reportlab anthropic pymupdf pdfplumber

export ANTHROPIC_API_KEY="sk-ant-..."

python app.py
# → API corriendo en http://localhost:8000
```

### Frontend (nueva terminal)

```bash
cd frontend

npm install

npm run dev
# → App en http://localhost:5173
```

## Uso

1. Abre http://localhost:5173
2. Crea una cuenta
3. Sube un PDF con estados financieros
4. Ve el análisis en tiempo real
5. Consulta el historial
6. Exporta el reporte en PDF

## Lo que incluye este MVP

- Login y registro con JWT
- Análisis de P&L con Claude (streaming)
- Historial de análisis por usuario
- Red flags priorizados por severidad (Alta/Media/Baja)
- Evidencias y preguntas para management call
- Exportación de reporte en PDF
- Base de datos SQLite (migrable a PostgreSQL)
