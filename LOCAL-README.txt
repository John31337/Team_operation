ZOO TEAM! — Local MERN / SQLite Edition

Stack
- React frontend shell
- Express REST API on Node.js
- SQLite database file: data\zoo-team.sqlite
- Uploaded images and documents are stored in the local data folder

Start on Windows
1. Install Node.js 22.13 or newer.
2. Double-click run-local.bat.
3. On first launch, the script installs npm dependencies and builds the React frontend. Keep an internet connection for that setup.
4. The browser opens http://127.0.0.1:8787.
5. For another computer on the same LAN, use this computer's LAN IPv4 address, for example http://192.168.1.25:8787. The launcher prints the detected address.

Development mode
If you start with `npm run dev`, open Vite's Network URL on the other computer, for example http://192.168.1.25:5173. Port 5173 serves the React app and proxies API requests to the local Express server on port 8787. Do not open port 8787 from another computer in this mode.

If another computer cannot connect, allow Node.js on the Windows private-network firewall prompt. Both computers must be on the same LAN, and this computer must stay powered on with the server window open.

Initial administrator login
Account ID: admin
Password: admin
Change this password after signing in.

Local data and backup
Records, accounts, and settings are stored in data\zoo-team.sqlite. Uploaded files are stored in data\uploads, grouped into folders such as project-requirements, project-note-images, and device-screenshots. Temporary uploads use data\tmp and are removed after saving. Back up both data\zoo-team.sqlite and the complete data\uploads folder with the server stopped. On first startup after updating, existing uploaded BLOBs are moved from SQLite into data\uploads and the database is compacted. The local edition does not synchronize with the hosted website. LAN visitors share this same data and should use individual accounts where appropriate.

To stop the server, close the “ZOO TEAM Local Server” command window.
