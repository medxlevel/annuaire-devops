FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    CONTACTS_FILE=/app/data/contacts.csv
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --create-home --uid 10001 annuaire \
    && install -d -o annuaire -g annuaire /app/data
COPY --chown=annuaire:annuaire contacts.csv /app/data/contacts.csv
COPY app.py ./
COPY templates/ templates/
COPY static/ static/

USER annuaire
EXPOSE 5000
HEALTHCHECK --interval=5s --timeout=3s --start-period=5s \
  CMD ["python", "-c", "from urllib.request import urlopen; urlopen('http://127.0.0.1:5000/healthz', timeout=2).close()"]
CMD ["waitress-serve", "--host=0.0.0.0", "--port=5000", "app:app"]
