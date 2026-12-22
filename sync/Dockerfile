FROM python:3.13-alpine
RUN mkdir /data && chown 1000:1000 /data
COPY server.py /server.py
USER 1000:1000
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=60s --timeout=5s CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:8787/health"]
CMD ["python3", "/server.py"]
