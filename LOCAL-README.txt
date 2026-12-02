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

Video meetings
- Open 视频会议 in the workspace, create a meeting, and share the invitation link.
  Invitees sign in with their existing accounts. Each meeting supports up to six
  participants. Cameras and microphones start off and can be enabled separately.
- For a same-computer test, open two browser profiles at http://127.0.0.1:8787.
  To invite people on other computers, create the room from the shared HTTPS URL.
- For HTTPS, use a reverse proxy that preserves the public Host header and
  forwards WebSocket upgrades, or start the Node server with a certificate and
  private key. Example in Windows Command Prompt:
    set "ZOO_TLS_CERT=C:\certs\team-cert.pem"
    set "ZOO_TLS_KEY=C:\certs\team-key.pem"
    npm start
  The certificate must be trusted by participants and cover the hostname or
  LAN address used in the invitation. The Windows launcher uses HTTPS when
  both variables are set or when data\https\server-cert.pem and
  data\https\server-key.pem are present. For a private CA, import only
  data\https\team-local-ca.cer into Trusted Root Certification Authorities
  on the host and each client. Keep the server key on the server.
- The default ICE configuration is for direct connections, typically within
  one LAN. For networks that need relaying, deploy a TURN service and set
  ZOO_MEETING_ICE_SERVERS to a JSON array of WebRTC ICE server entries (urls,
  username, credential). The settings are sent to signed-in meeting users.

Direct chat
- Open 聊天 from the workspace and select an account. A contact can receive
  messages on their next login even if they are offline when you send.
- Select a contact and click 语音通话. The recipient can accept or decline
  while their workspace is open. Either person can hang up. Access the
  workspace over HTTPS on LAN clients and allow microphone access. Voice
  calls use the same ZOO_MEETING_ICE_SERVERS configuration as video meetings.
- Messages and attachment metadata are stored in the separate chat database.
  Each uploaded file or folder is limited to 2 GB (2 GiB). A folder is stored
  as a ZIP, with the limit measured on the original files combined. Use
  上传文件夹 to pick a folder, or drag it into the composer to include empty
  subfolders when the browser supports directory drops. A folder upload can
  contain up to 10,000 entries. Uploads
  of 100 MB (100 MiB) or more expire after 7 days. The server removes expired files
  at startup and checks every 15 minutes while running. Message text and the
  expired attachment name remain in chat. Server path shares have no expiry.
  Files are streamed to disk under
  data\chat-attachments\YYYY-MM\week-NN, using the server's local date and
  Monday-start weeks of the month. Existing files move into that layout at
  startup. Images open in a preview. Other attachments can be saved with 保存到.
- On the server itself, sign in as an administrator and paste an absolute file
  or folder path into the chat's server path field. Conversation members can
  use 保存到 to choose where to save the file or the on-demand folder ZIP.
  The save picker needs a supported browser and a secure context such as HTTPS.
  Otherwise the browser handles the download using its download preferences.
  Chat stores the path and reads the current contents in place.
- The directory lists existing workspace members and accounts. Signed-in
  members with an open workspace, chat, or meeting page show as online.
  Closing the last page clears the online status at the next chat refresh.
  An abrupt network loss may take up to 30 seconds to detect.
- Create a group with 建群. The group creator can add members later. A team
  leader or administrator can dissolve a group they belong to.
- Opening a conversation shows its latest 50 messages. Scroll to the top
  to load older messages. Press Enter to send, or Ctrl+Enter or Shift+Enter
  to insert a new line.
- Right-click a message and choose 引用 to quote it in your reply. With the
  message focused, Shift+F10 opens the same menu.
- Choose 撤回 in that menu to remove a message you sent from the conversation.
  It leaves a recall notice and disables attachment access.
- Back up data\zoo-chat.sqlite and data\chat-attachments with the server
  stopped. Existing private messages, unread state and attachments migrate
  from the workspace database on first startup.
- Toggle Windows desktop alerts with the bell next to the workspace theme button. Allow browser
  notifications on the HTTPS site (localhost also works). Keep a signed-in
  workspace, chat, or meeting tab open to receive alerts.
- To share an existing server file without copying it, sign in as an
  administrator on the server itself using localhost or 127.0.0.1. Open a
  conversation, click 服务器文件, paste the full file path, and send. Recipients
  download from the original location. The link stops working if the file is moved.
