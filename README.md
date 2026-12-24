# Winter Eve — Live Wallpaper

Cozy Christmas Eve live wallpaper with real webcam motion detection, scheduled capture mode, and sightings log.

## Run Locally

**Prerequisites:** Node.js 22+

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run the app:
   ```bash
   npm run dev
   ```

## Deploy to GitHub Pages

This project includes `.github/workflows/deploy.yml`, which builds the app and deploys `dist/` (including the optimized 7 MB `wallpaper-1080p.mp4` video and poster) to GitHub Pages on every push to `main`.

1. Push this repository to GitHub (make sure `.github/workflows/deploy.yml` and `public/assets/aistudio/` are included).
2. In your GitHub repo, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main` (or run the **Deploy to GitHub Pages** workflow manually from the **Actions** tab).

## Shortcuts

- **S**: Open/close private setup panel
- **K**: Open/close Santa Cam view
- **Esc**: Close open panels and modals
