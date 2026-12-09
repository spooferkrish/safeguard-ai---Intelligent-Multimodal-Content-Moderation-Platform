**Development Environment Decision – SafeGuard AI**

For the initial development phase, DO NOT use Docker or Docker Compose.

Development must run natively on Windows 11.

Requirements:

1. Frontend: Next.js + TypeScript, executed using npm.
2. Backend: Python + FastAPI, executed using a Python virtual environment.
3. Database: SQLite using SQLAlchemy 2.0 and Alembic.
4. Database location: backend/data/safeguard.db.
5. Keep frontend and backend independently executable.
6. Use environment variables for configuration and Azure credentials.
7. Ensure the application does not depend on Docker networking or container-specific paths.
8. Implement persistent SQLite storage.
9. Keep the architecture containerization-ready.

**Future requirement:**

When I explicitly request containerization, create production-ready Dockerfiles for the frontend and backend and a Docker Compose configuration. Do not introduce PostgreSQL or unnecessary containers.

The application architecture must allow Docker to be introduced later without rewriting business logic or application functionality.