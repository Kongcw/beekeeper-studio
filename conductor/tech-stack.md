# Technology Stack

## Core Frameworks & Languages
*   **Runtime & Shell:** [Electron](https://www.electronjs.org/) (Desktop application framework)
*   **Frontend Framework:** [Vue.js 2.7](https://vuejs.org/) (Progressive JavaScript framework)
*   **Programming Language:** [TypeScript](https://www.typescriptlang.org/) (Statically typed JavaScript)

## Build & Package Management
*   **Package Manager:** [Yarn](https://yarnpkg.com/) (using Workspaces for monorepo management)
*   **Bundler (Renderer):** [Vite](https://vitejs.dev/) (Fast frontend build tool)
*   **Bundler (Main Process):** [ESBuild](https://esbuild.github.io/) (Extremely fast JavaScript bundler)

## Styling & UI Components
*   **Styling:** [SCSS](https://sass-lang.com/) (CSS preprocessor)
*   **UI Library:** Internal `@beekeeperstudio/ui-kit` (Vue component library)

## Data Management
*   **Internal Database:** [SQLite](https://www.sqlite.org/) via [TypeORM](https://typeorm.io/) (for application data like saved connections and settings)
*   **External Database Support:** Supports 15+ databases including PostgreSQL, MySQL, SQL Server, Oracle, MongoDB, Redis, and more.

## Quality Assurance
*   **Unit & Integration Testing:** [Jest](https://jestjs.io/)
*   **End-to-End Testing:** [Playwright](https://playwright.dev/)
*   **Linting:** [ESLint](https://eslint.org/)
