This protocol describes the standalone SQLite service and the original MARS client in zonzujiro/mars. KPK v6 has a separate server adapter.

# Edition 2 organizer service

The signed event package supplies the authority, release and service URL. The [local service guide](../services/event-server/README.md) covers enrollment and local development. Keep test players and keys synthetic. The training simulator and offline packages never publish.

## Map and schedule

Open Налаштування and sign in as organizer with the event key. The schedule editor offers local settings and a separate publication review for the seven thresholds and the emission schedule. Confirm the reviewed values and check the server acknowledgement. A stale schedule needs a refresh before editing.

Зберегти на КПК applies both settings locally even when the event service is unavailable. The local override survives reconnect until a newer configuration arrives. Переглянути зміни and Підтвердити публікацію send the reviewed version to the event server. The last acknowledged version and local override status survive closing and reopening the editor. Acknowledgement does not prove delivery to individual players.

Знайти за ID posts a signed LOOKUP to the event service. The query is restricted to one active enrollee and the current release. The clock must be within two minutes of the server. The response contains only the requested ID, public device key, callsign and request ID. Use Оновити за ID after a device replacement.

In Редактор мапи, edit the shared layer and select Опублікувати мапу. Review the object count before confirmation. Publishing an empty map clears the shared layer. Personal markers and local drafts survive sync. If the network fails, the draft remains editable. Refresh before retrying when another organizer may have published. For a small offline map use Застосувати й показати QR мапи.

The service checks the signed MAP envelope against the event authority, release, revision and object limits. The latest valid revision travels on normal sync and is verified again on the receiving device. A receipt confirms server storage only. Enrolled players sync at startup, on reconnection, on demand, every two minutes while alive and every 30 seconds while dead. Keep organizer clocks synchronized because QR and service map revisions share the millisecond clock.

## Delivery

Each player can have ten pending organizer commands across role, healing, revival and award grants. The newest arrivals take precedence. The network window closes twelve hours after issue, limited by server receipt time and event expiry. Payment delivery is separate. Expired and superseded entries stay in the local audit history. An addressed QR may still be scanned directly, including after loss of network confirmation. Existing operation IDs prevent a second application.

## Event results

The event server stores synchronized player results in SQLite. With MARS_DB set, run node services/event-server/local.mjs results TRAIN on the operator machine. Keep the full event record private.

## Regression checks

Run `node --test tests/service-173.test.mjs tests/service.test.mjs tests/online.test.mjs` with Node 26.15.1. The browser test uses synthetic players and a loopback service. Set PREVIEW to a private output prefix to capture map confirmation and failure states.
