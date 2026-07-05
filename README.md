# Maze Artisan

This document provides instructions on how to run, build, and deploy Maze Artisan. The project is built using React and Vite.

## Prerequisites

-   [Node.js and npm](https://nodejs.org/) (v18 or higher recommended) installed.

## Development

These instructions will get you a copy of the project up and running on your local machine for development and testing purposes.

1.  **Install Dependencies:**
    Open your terminal, navigate to the project's root directory, and run:
    ```bash
    npm install
    ```
    This command installs all the necessary packages defined in `package.json`.

2.  **Run the Development Server:**
    Once the installation is complete, start the Vite development server:
    ```bash
    npm run dev
    ```
    This will start a local web server (usually at `http://localhost:5173`) with Hot Module Replacement (HMR) enabled, meaning changes you make to the code will be reflected in the browser instantly without a full page reload.

## Building for Production

When you are ready to deploy the application to a live web server, you need to create a production-ready build.

1.  **Run the Build Command:**
    ```bash
    npm run build
    ```
    This command will bundle the application, optimize it for performance, and output the static files into a `dist` directory. The `vite.config.ts` is configured to build the app for deployment to a sub-directory named `/MazeArtisan/`.

2.  **Deploy the `dist` Folder:**
    Upload the entire contents of the `dist` folder to the `/MazeArtisan/` directory on your web server (`8bits.ca`). The final structure on your server should look like this:

    ```
    /MazeArtisan/
    ├── index.html
    └── /assets/
        ├── index-XXXXXXXX.js
        └── index-XXXXXXXX.css
    ```
    *(The filenames in the `assets` folder will have unique hashes)*.

## Packaging as a Standalone Desktop App (using Electron)

You can package this web application into a desktop app for Windows, macOS, or Linux using Electron.

### Prerequisites

-   Everything from the "Development" section.
-   Electron installed as a dev dependency (this is already included in `package.json`).

### Running the Desktop App

1.  **Build the Web App:**
    First, you must create a production build of the web application. This ensures the Electron app runs the latest, optimized code.
    ```bash
    npm run build
    ```

2.  **Start Electron:**
    With the build complete, you can now launch the desktop app from your terminal:
    ```bash
    npm run electron:start
    ```
    This will launch Maze Artisan in a native desktop window, loading the content from the `dist` folder.
