# PHASE 6 – AUTHENTICATION AND ROLE-BASED ACCESS CONTROL

Implement secure authentication and authorization.

## 1. Authentication

Implement:
- User registration.
- Login.
- Logout.
- Password hashing.
- JWT access tokens.
- Token expiration.
- Secure authentication handling.
- Password validation.
- Protected routes.

Use an appropriate secure password hashing library such as Argon2.

Never store plaintext passwords.

## 2. User roles

Implement these roles:

### Admin
- Manage users.
- Configure moderation policies.
- View all submissions.
- Access analytics.
- Review audit logs.

### Moderator
- Access review queue.
- Inspect flagged content.
- Approve or reject submissions.
- Record review comments.

### User
- Submit text and images.
- View own submission history.
- View moderation results.
- Request eligible AI rewrites.

## 3. Backend authorization

Implement reusable authorization dependencies.

Verify permissions on the backend for every protected operation.

Never rely only on frontend role restrictions.

Prevent unauthorized users from accessing other users' submissions.

## 4. Database

Use existing SQLite Users model.

Add or update fields and migrations only when required.

## 5. Frontend

Implement:
- Login.
- Registration.
- Protected routes.
- Role-aware navigation.
- User profile.
- Unauthorized access pages.

## 6. Security verification

Test:
- Invalid credentials.
- Expired tokens.
- Unauthorized API requests.
- Role privilege escalation.
- Cross-user data access.
- Password hashing.
- Token handling.

Document authentication and authorization architecture.