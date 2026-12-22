# Sync

Keeps the Play page's games and record the same on every device you play on. It is a small server
you run yourself. The site works exactly as it always has without one.

One Python file, no packages, about 12 MB of memory. It holds one locked parcel per set of devices. The
parcel is encrypted in the browser with a code the server is never given, so neither it nor anyone
who gets hold of its files can read your games.

## Set it up

You need Docker, a name for it to answer to, and something in front that does https: the site is
https, and a browser won't let it talk to anything that isn't.

**1. Start it.** Save [`compose.yaml`](compose.yaml) anywhere, or paste it into whatever you manage containers
with (Arcane, Portainer, Dockge), and bring it up. It builds itself from this folder, so there is nothing
else to copy.

```bash
docker compose up -d
```

**2. Put https in front.** With Caddy on the same machine, that is three lines, using a name of your own:

```
sudoku.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

If Caddy runs in a container too, put both on one Docker network, drop the `ports` from
`compose.yaml` and point it at `ast-sync:8787`.

**3. Check it.** Open `https://sudoku.example.com` on the phone or whatever else will be using it. It should
say *Sync is running.*

**4. Connect the first device.** On the Play page, open **Your record**, and under **On your other devices** type
the name and press **Connect**.

**5. Add the others.** Press **Add a device** there and open the link it gives you on the next one. On an
iPhone or iPad with the site on the Home Screen, copy the link and paste it into the same place
*inside the app*: the app and Safari keep separate records, and a tapped link opens in Safari.

## At home only, or everywhere

It doesn't have to be reachable from outside. If the name only works at home, your devices catch up
when they get home, and until then each carries on by itself. Point the name at the machine in your own
DNS (a *DNS rewrite* in AdGuard Home, a *local DNS record* in Pi-hole). Caddy then needs a way to get a
certificate that doesn't involve being visited from outside, which is the DNS challenge.

Chrome asks once whether the site may talk to devices on your local network. Say yes, or it can't.

## What it does with your games

- Nothing you have done is thrown away by syncing. The record adds up what each device has counted, and
  an unfinished puzzle is kept from whichever device played it last.
- The board in front of you never changes under your hands. If the same puzzle has moved on elsewhere
  you're asked. Only a page you have just opened, with a board untouched since the devices last agreed, catches
  up by itself.
- **Clear the record** clears it on all of them.
- Settings stay with each device.
- **The link is the key.** Anyone who has it can see and change your games. If one gets out, press **Stop** on
  every device, and connect afresh with the address alone, which makes a new one.

## Settings

| Variable | Default | |
|---|---|---|
| `ORIGINS` | `https://kvalnir.github.io` | sites allowed to use it, with commas between |
| `BOXES` | `20` | how many separate sets of devices it will hold |
| `LIMIT` | `2097152` | the largest parcel, in bytes |
| `PORT` | `8787` | |
| `DATA` | `/data` | where `sync.sqlite` goes |

To update it: `docker compose build --pull && docker compose up -d`. There is no need to back it up. Every
device has all of it, and if the server loses everything, the next one to connect puts it back.
