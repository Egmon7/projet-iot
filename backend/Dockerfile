FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir fastapi==0.115.6 uvicorn==0.34.0 httpx==0.28.1 argon2-cffi==23.1.0 PyJWT==2.10.1 python-multipart==0.0.20
COPY . .
RUN mkdir /data
