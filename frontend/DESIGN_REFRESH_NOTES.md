# Ghost Contracts frontend structure update

- Preserved the existing ivory, midnight-navy, muted-blue and editorial-serif visual system.
- Kept the homepage as the public-facing introduction and routed its primary action to `/workspace`.
- Removed the embedded upload workspace from the homepage so contract analysis has a dedicated application route.
- Added `/workspace` with a restrained sidebar and workspace header, reusing the existing `ContractUpload` component and its backend integration.
- No backend, API endpoint, upload validation, preview, or AI-analysis logic was changed.

## Local run

From `D:\GhostContracts\frontend`:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000` for the homepage and `http://localhost:3000/workspace` for the application workspace.
