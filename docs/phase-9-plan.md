# Phase 9 delivery boundaries

Preserve native Windows development and all Phase 8 behavior. Containerize the
existing Next.js/FastAPI applications with one SQLite writer and persistent private
uploads. Azure work is preparation only: no resources or public deployment.

Twenty descriptive delivery commits cover:

- Scope and verification boundaries.
- Backend file-secret loading.
- Public versus internal frontend API configuration.
- Standalone frontend production image.
- Backend production image and schema startup gate.
- HTTPS Compose networking and persistent storage.
- Explicit initialization, backup, and restore operations.
- Isolated container browser fixtures.
- Production persistence and authenticated smoke checks.
- Bounded live Azure verification.
- Container security and proxy trust checks.
- Azure single-host storage configuration.
- Azure operations and deployment instructions.
- Architecture and database diagrams.
- API documentation.
- Portfolio README and installation guide.
- Reviewed portfolio screenshots and feature guide.
- Full regression verification and necessary fixes.
- Image/dependency/security verification and necessary fixes.
- Final report and project status/context.

Live verification permits at most one guarded OpenAI request and six Content
Safety requests. Count shield and revalidation requests in that limit. Never
retry paid requests automatically, relax eligibility, or describe fixture results
as Azure output. Synthetic browser/persistence checks use separate Compose
projects and volumes and never seed or overwrite native/private production data.

Proof includes actual builds/startup, TLS/cookies/CORS, SSR, all browser journeys,
database and image preservation across recreation/rebuild, safe shutdown,
secret/image checks, applicable lint/types/tests, screenshots, and limitations.
Docker Desktop's Linux engine was available at implementation start.
