<div align="center">

<img src="public/favicon.svg" alt="" width="88">

# Strate

**Your Freebox, layer by layer.**<br>
A fancier web interface for the Freebox Server, built on its official local API.

[![CI](https://github.com/ChxGuillaume/Strate/actions/workflows/ci.yml/badge.svg)](https://github.com/ChxGuillaume/Strate/actions/workflows/ci.yml)
[![Image](https://img.shields.io/badge/image-ghcr.io%2Fchxguillaume%2Fstrate-e8301f)](https://github.com/ChxGuillaume/Strate/pkgs/container/strate)
![Platforms](https://img.shields.io/badge/platforms-amd64%20%7C%20arm64-3d2526)
![Nuxt 4](https://img.shields.io/badge/Nuxt-4-3d2526)

<img src="docs/overview.webp" alt="Overview: live traffic streams through the Freebox, above devices stacked by connection">

<sub>All screenshots use made-up data.</sub>

</div>

## Features

- **Live overview.** Traffic streams through the box in real time, and devices sit on the layer they connect with: wired, 6, 5 or 2.4 GHz.
- **Nearly everything Freebox OS does.** Internet, Wi-Fi, devices, network, ports, VPN, parental control, files, downloads, sharing, TV, phone, home, virtual machines, storage and system.
- **Quick search.** Press Ctrl K (⌘ K on a Mac) to jump to a page, or find a device by name, brand, IP or MAC.
- **Sign in your way.** Pair once on the Freebox, then come back with a passkey or a password from any browser.
- **Looks good everywhere.** Three colour sets, light and dark, from phone to wide screen.

<table>
  <tr>
    <td width="50%"><img src="docs/devices.webp" alt="Devices table with IPv4, IPv6, MAC and signal"><br><b>Devices.</b> Sort by any address, pick your columns, forget old ones in bulk.</td>
    <td width="50%"><img src="docs/internet.webp" alt="Internet page with connection details and traffic history"><br><b>Internet.</b> Line status and traffic history.</td>
  </tr>
  <tr>
    <td><img src="docs/radio.webp" alt="Wi-Fi radio settings with airtime chart"><br><b>Wi-Fi.</b> Channels, standards and airtime for each band.</td>
    <td><img src="docs/vpn.webp" alt="WireGuard QR code for a VPN user"><br><b>VPN.</b> WireGuard users with a QR code to scan.</td>
  </tr>
</table>

### Pick your colours

| Free red | Sunset | Lagoon |
|---|---|---|
| ![Free red, light](docs/overview-light.webp) | ![Sunset, dark](docs/sunset.webp) | ![Lagoon, light](docs/lagoon.webp) |

### On your phone

<div align="center"><img src="docs/phone.webp" alt="Overview, devices and pairing on a phone" width="760"></div>

## Install

You need Docker on a machine in the **same home network as the Freebox**. A Raspberry Pi is enough.

```sh
curl -O https://raw.githubusercontent.com/ChxGuillaume/Strate/main/compose.yaml
docker compose up -d
```

1. Open `http://<your server>:3000` and choose **Start pairing**.
2. Accept on the Freebox screen.
3. New apps only get basic permissions. In the original Freebox OS, go to **Paramètres → Gestion des accès → Applications**, edit “Strate” and tick what you need. Most changes need “Modification des réglages de la Freebox”. Then press **Check again**.

To update: `docker compose pull && docker compose up -d`.

### Behind Traefik

Passkeys need HTTPS and a domain name. Replace `ports` with labels such as these, and limit access to your own network:

```yaml
    labels:
      - traefik.enable=true
      - traefik.http.routers.strate.rule=Host(`strate.example.com`)
      - traefik.http.routers.strate.entrypoints=websecure
      - traefik.http.routers.strate.tls=true
      - traefik.http.routers.strate.middlewares=strate-local
      - traefik.http.middlewares.strate-local.ipallowlist.sourcerange=192.168.1.0/24
      - traefik.http.services.strate.loadbalancer.server.port=3000
```

### Settings

| | |
|---|---|
| `NUXT_FREEBOX_URL` | Freebox address. Default: `https://mafreebox.freebox.fr` |
| `PORT` | Port inside the container. Default: `3000` |
| `/app/.data` | Saved sign-ins, encrypted. Keep it between updates. With a bind mount, the folder must be writable by user 1000. |

| Image tag | Contents |
|---|---|
| `latest` | Latest `main` |
| `1.2.3`, `1.2` | Releases, from `v1.2.3` git tags |
| `sha-…` | One exact commit |

## Security

> [!IMPORTANT]
> Whoever holds the sign-in cookie controls the Freebox. Keep Strate on your home network or VPN, and use HTTPS.

- Someone who opens the page without pairing or a saved sign-in gets nothing.
- The Freebox token lives in an `httpOnly`, `SameSite=Strict` cookie. **Saved sign-in** also stores it on the server, encrypted with AES-256-GCM. The key comes from your passkey (WebAuthn PRF) or password (scrypt) and is never stored.
- **Strate Mobile** can sign in through `/connect`. After you agree, the app swaps a code for the Freebox token. The code works once, for one minute, and only for the app that asked.
- After 5 wrong passwords, everyone waits, from 30 seconds up to 15 minutes.
- **Sign out** forgets the cookie in that browser only. To revoke access everywhere, delete the app in Freebox OS.
- Each passkey belongs to the address it was created on. iPhones need iOS 18.4 or later. Over plain HTTP, a password crosses your network unencrypted.

## Develop

```sh
pnpm install
pnpm dev
```

| Command | Does |
|---|---|
| `pnpm test` | Unit tests |
| `pnpm typecheck` | Type check |
| `pnpm build` | Production build, started with `node .output/server/index.mjs` |

- `server/` proxies `/api/fbx/*` and `/_ws/*` to the box over HTTPS, trusting the Freebox root certificates in `server/utils/ca.ts`. Browsers cannot call the API directly: no CORS, a private CA, and WebSockets that need an auth header.
- `Settings.vue` turns a config endpoint plus a field list into a form and sends only what changed. `Resource.vue` does the same for lists. Most pages are declarations on top of these two.
- `LayersMap.vue` draws the overview and `LayersArt.vue` the page headers. Colour sets live in `main.css`.

**Not covered yet:** 4G modem details, Wi-Fi factory values per radio, contact photos, uploading over FTP, and registering new push notification targets.

---

<sub>Strate is an unofficial project. It is not affiliated with or endorsed by Free or Iliad. Freebox is their trademark.</sub>
