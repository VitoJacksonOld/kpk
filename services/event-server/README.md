# Edition 2 event service · local pilot

Use Node 26.15.1 and a private SQLite file outside the repository. SQLite support in this Node version is experimental. Run from the repository root. Only a local operator with access to the database can change enrollment or read individual results. An organizer with the event key can also publish settings and shared maps. The HTTP process binds to loopback. Use synthetic data.

See [organizer publication and database results](../../docs/service-173.md) for the 1.73 workflows.

```sh
export MARS_DB="$HOME/private/mars-test.sqlite"
export MARS_ORIGIN="http://127.0.0.1:5173"
node services/event-server/local.mjs create TRAIN "$HOME/private/event.json"
node services/event-server/local.mjs serve
```

Create the private directory first. The create input has an authority field containing the event organizer's base64url Ed25519 public key and optionally expires in Unix milliseconds. Use a fresh event ID per game. In the signed edition 2 field manifest use the same authority, a positive integer release and service set to http://127.0.0.1:4188 on the same computer. Ordinary offline packs omit service. Never include private issuer keys in packages or the repository. Keep distribution on the existing signed package, download and peer import paths. A configuration update cannot replace an installed package.

In a second shell with the same MARS_DB, enroll each player using the registration QR under Journal → Сервер гри. Confirm the physical player, device and event first. Save the decoded JSON containing player, session and issuer to a private file. The first successful sync requires enrollment. The standard offline player ID is a separate QR.

```sh
node services/event-server/local.mjs enroll TRAIN "$HOME/private/player.json"
node services/event-server/local.mjs publish TRAIN "$HOME/private/config.json"
node services/event-server/local.mjs results TRAIN
```

Example publication input

```json
{
  "version": 1,
  "release": 1,
  "clock": "local",
  "schedule": [{ "minute": 720, "seconds": 600 }],
  "thresholds": [-72, -55, -42, -72, -60, -48, -65]
}
```

Publish returns the stored configuration. Repeating the same version and payload is safe. Changes require a higher version. The client uses the device's local clock and applies only a matching release. Check device clocks before play. Schedule changes keep already processed minutes. The client requests updates at startup, reconnect, every two minutes, every 30 seconds during recovery and on demand. Configuration rides on that request.

Use results only on a private console. It includes signed codes, enrollment and operator audit records. Use disable with a player record to suspend access. Use replace with the same player and a new session and issuer after disabling the old binding. Rebinding never copies money. Reconcile existing progress before replacement. Older snapshots cannot overwrite scores. Disconnected phones cannot learn revocations immediately.

A player sees the top 20 plus their own rank. Equal scores share a competition rank. A second claimant for an open payment creates a dispute. Use review with a private JSON object containing id and note to record the organizer's decision. A note does not move funds. No automatic refund or wallet restoration is implemented. Treat all phone-reported scores and balances as participant claims. The pilot has no independent source of field telemetry.

The service stores event records until the operator removes them. Stop the service and back up the private database before recovery work. Test restoration with a copy. For a real deployment, agree retention, key custody, clock, settlement and lost-device procedures, and provision authenticated TLS hosting. Keep this loopback pilot isolated from the public internet.

Run node --test tests/service.test.mjs and npm test for service and integrated browser coverage. The development and APK training packs remain offline by default.

### Local schedule publication

POST /{event}/publish accepts only a signed CONFIG envelope from the provisioned event authority. Its item is the serialized local schedule, seven thresholds, release, clock and version. Provision release on creation, or the existing configuration release applies with a default of 1. Submit the next revision or retry the identical current revision. The server reads back the persisted version. Reconcile other devices through normal sync. Training cannot publish. Keep the private operator JSON outside packages and Git. Sign out in the operator view to remove the in-memory reference. This does not delete the original file.

The local pilot returns all participant-visible PAY statuses so late changes survive recent-history rollover. Size and retention need field review before deployment.
