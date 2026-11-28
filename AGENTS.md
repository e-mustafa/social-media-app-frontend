# Talkify Social Media – Project AI Development Rules

## 1. Project Structure

The workspace contains two independent Git repositories:

- `social-media-app-frontend/`
- `social-media-app-backend/`

The workspace root is not a Git repository.

Shared documentation must be stored in:

`./docs/`

## 2. Backend Is READ-ONLY

This is a strict restriction.

- Never modify Backend source code.
- Never modify Backend configuration.
- Never modify Backend dependencies.
- Never change Backend environment files.
- Never stage or commit Backend modifications.
- Never push Backend changes.
- Never switch Backend branches.

Backend inspection is allowed for understanding API contracts, authentication, authorization, Socket.IO events, and compatibility.

Backend modifications require explicit permission from the user for the specific task.

If a Frontend feature requires unsupported Backend functionality, document it in:

`./docs/phase-7-backend-feature-gaps.md`

## 3. Frontend Technology Stack

Respect the existing stack:

- Next.js App Router.
- React 19.
- TypeScript.
- Tailwind CSS v4.
- shadcn/ui.
- TanStack Query.
- Zustand.
- Socket.IO.
- next-intl.
- Custom JWT authentication.

Do not introduce alternative frameworks or libraries without justification and approval where appropriate.

## 4. API Communication

- Use native Fetch through the existing `apiClient`.
- Never introduce Axios.
- Reuse existing API infrastructure.
- Preserve existing refresh-token behavior.
- Respect the actual Backend request and response contracts.
- Never invent endpoints or Socket.IO events.
- Handle authentication errors centrally where appropriate.
- Avoid duplicated API logic.

## 5. Authentication & Session Lifecycle

Preserve the established custom JWT authentication architecture.

Pay special attention to:

- Access token lifecycle.
- Refresh token rotation.
- HttpOnly cookies.
- Concurrent refresh requests.
- Session restoration.
- Logout and logout-all.
- Unverified account handling.
- Protected and guest routes.
- AuthContext synchronization.
- Socket.IO authentication and reconnection.

Never introduce Auth.js, NextAuth, or Clerk.

Do not duplicate authentication state across unrelated stores or contexts.

## 6. React & Next.js Architecture

- Prefer Server Components by default.
- Use Client Components only when browser APIs, interactions, or client-side state are required.
- Keep client boundaries as small as possible.
- Avoid unnecessary `useEffect`.
- Avoid derived state when it can be computed.
- Avoid setState inside effects when a better React pattern exists.
- Keep components focused and reusable.
- Separate business logic from UI.
- Use custom hooks for cohesive reusable behavior.
- Avoid oversized components.
- Avoid unnecessary prop drilling.
- Use composition appropriately.
- Follow React 19 and current Next.js App Router best practices.

## 7. Component Organization

Organize code by feature and responsibility.

Prefer a structure that separates:

- Components.
- Hooks.
- Services.
- API operations.
- Types.
- Schemas and validation.
- State management.
- Utilities.

Do not create folders or layers without a genuine architectural reason.

Do not move existing files merely to achieve theoretical folder uniformity.

Review import dependencies before splitting or moving components.

## 8. UI & Design System

- Prefer existing shadcn/ui components.
- Use Lucide icons consistently.
- Preserve Talkify's Facebook-like social application experience.
- Avoid turning the UI into an admin dashboard.
- Maintain consistent spacing, typography, colors, and interaction patterns.
- Ensure responsive behavior across desktop, tablet, and mobile.
- Preserve existing visual identity.

## 9. Internationalization & RTL

The application supports:

- Arabic.
- English.

All new UI must support RTL and LTR correctly.

- Use logical CSS properties.
- Avoid unnecessary physical left/right positioning.
- Use next-intl.
- Keep translations in the correct locale files.
- Do not hardcode user-facing strings.
- Verify both languages after UI changes.

## 10. Tailwind CSS

- Use Tailwind CSS v4.
- Do not create `tailwind.config.js`.
- Follow the existing CSS architecture.
- Avoid arbitrary values when design tokens or existing utilities are appropriate.
- Prefer logical RTL-compatible utilities.

## 11. Chat & Socket.IO

Preserve the existing real-time architecture.

Test:

- Existing conversations.
- Temporary new conversations.
- First-message acknowledgment.
- Conversation ID migration.
- Message deduplication.
- Socket authentication.
- Reconnection.
- Group conversations.
- Notifications.
- Unread counts.

Never replace real Socket.IO behavior with fake APIs.

## 12. File and Code Comments

All code comments must be in English.

Translate important Arabic code comments into accurate English when they are useful.

Remove redundant or misleading comments.

Do not translate Arabic localization content or user-facing text.

## 13. Git Workflow

Frontend and Backend have separate Git histories.

- Preserve existing branches and user changes.
- Never switch branches without approval.
- Never use `git add .`.
- Stage only task-specific files with explicit paths.
- Never commit or push without explicit approval.
- Never merge or create PRs without explicit approval.

When a task is completed:

1. Show Git status.
2. Identify task-specific changes.
3. Stage only appropriate task-specific files.
4. Propose a Conventional Commit message.
5. Stop and wait for approval.

## 14. Documentation

All shared project reports belong in:

`./docs/`

Preserve existing reports.

Do not inspect the `zzz/` archive under any circumstances.

## 15. Verification

For every meaningful Frontend change:

- Run relevant tests.
- Run TypeScript checks.
- Run ESLint.
- Verify the production build when appropriate.
- Test affected user journeys.
- Verify Backend compatibility.
- Check Arabic and English where relevant.

Never claim that a feature works based only on static code inspection.

## 16. No Unrelated Refactoring

Only modify files necessary for the current task.

When a broader architectural issue is discovered:

- Document it.
- Explain its impact.
- Propose a separate task.
- Do not silently expand the current scope.