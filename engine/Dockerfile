FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY climbetter_engine ./climbetter_engine
CMD ["python", "-m", "climbetter_engine"]
