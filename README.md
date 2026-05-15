# MediFirst

MediFirst is a full-stack AI triage and rural healthcare accessibility app built with Flask, React, SQLite, and local ML logic.

## Features

- JWT authentication with SQLite-backed users
- Chat-based triage with local NLP and RandomForest severity prediction
- Emergency keyword override for urgent symptoms
- Voice input via browser SpeechRecognition
- Offline queueing and later sync
- Rural mode with larger controls and multilingual UI
- Nearby healthcare centers on OpenStreetMap + Leaflet
- Downloadable PDF triage reports
- Community worker batch screening

## Project Structure

- `backend/` Flask API, database, ML, and PDF generation
- `frontend/` React + Vite UI
- `dataset/` local training and healthcare center data

## Run Locally

### Backend

```bash
cd medifirst-ai-triage/backend
python -m pip install -r requirements.txt
python app.py
```

The backend writes its live port to `.runtime/backend.json` and automatically falls back to the next free port if `5001` is busy.

### Frontend

```bash
cd medifirst-ai-triage/frontend
npm install
npm run dev
```

The app runs on `http://localhost:5173` and proxies `/api` to the live backend port automatically.

## Environment Variables

- `JWT_SECRET_KEY` optional secret for auth tokens
- `HOST` optional backend bind host, defaults to `127.0.0.1`
- `PORT` optional backend port override, defaults to `5001`
- `FLASK_DEBUG` set to `1` to enable Flask debug/reload mode
- `VITE_API_URL` optional frontend API base URL, defaults to `/api`

## Notes

- The severity model is auto-trained the first time the backend starts if the saved model file is missing.
- Nearby center data is local and can be swapped with a real clinic dataset later.
- Offline triage sessions are queued in the browser and synced when connectivity returns.
- The frontend Vite dev server dynamically proxies `/api` requests to the backend port stored in `.runtime/backend.json`.
