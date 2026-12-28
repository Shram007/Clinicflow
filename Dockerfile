# One container: FastAPI serves the API and the built React app.
FROM node:22-alpine AS frontend
WORKDIR /app
COPY clinicflow/frontend/package.json clinicflow/frontend/package-lock.json ./
RUN npm ci
COPY clinicflow/frontend ./
RUN npm run build

FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 STATIC_DIR=/app/static
WORKDIR /app
COPY clinicflow/backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY clinicflow/__init__.py clinicflow/__init__.py
COPY clinicflow/backend clinicflow/backend
COPY --from=frontend /app/dist static
RUN useradd --no-create-home clinicflow
USER clinicflow
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=2)"]
CMD ["uvicorn", "clinicflow.backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
