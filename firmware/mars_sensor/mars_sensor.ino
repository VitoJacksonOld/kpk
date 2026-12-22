// М.А.Р.С. — датчик гравця (КПК), версія 0: тест «залізо + ефір + Bluetooth».
// Робить три речі:
//  1) раз на ~1,5 с сканує Wi-Fi і шукає маяки з BSSID 02:4D:41:тип:рівень:номер;
//  2) сигналізує: світлодіод і (якщо підключена) пищалка частішають, коли маяк ближче;
//  3) віддає знайдений маяк телефону по Bluetooth (BLE GATT), щоб КПК його бачив.
// Повної ігрової логіки (здоров'я, радіація, відрахунок викиду) тут ще немає — це наступний крок.
#include <WiFi.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include <Preferences.h>

// ---- налаштування ----
const int LED_PIN    = 8;     // синій світлодіод SuperMini (світиться при LOW)
const int BUZZER_PIN = 3;     // пищалка (необов'язково): + на GPIO3, другий контакт на G
const int RSSI_IN    = -78;   // сильніше за це значення (в dBm) — ти «в зоні» маяка
const int RSSI_NEAR  = -50;   // дуже близько
// ----------------------

#define SVC_UUID   "4d415253-0001-4000-8000-00805f9b34fb"
#define CHR_STATE  "4d415253-0002-4000-8000-00805f9b34fb"  // читання + сповіщення: "тип|рівень|номер|rssi"

BLEServer*         srv   = nullptr;
BLECharacteristic* chSt  = nullptr;
bool               conn  = false;
Preferences        prefs;
String             lastMsg = "-";

class SrvCb : public BLEServerCallbacks {
  void onConnect(BLEServer*)    override { conn = true; }
  void onDisconnect(BLEServer*) override { conn = false; BLEDevice::startAdvertising(); }
};

void beep(int ms, int hz = 2400) { if (BUZZER_PIN >= 0) tone(BUZZER_PIN, hz, ms); }
void led(bool on) { digitalWrite(LED_PIN, on ? LOW : HIGH); }

const bool    SIGNAL = false;   // true = блимати/пищати біля маяка
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT); led(false);
  if (BUZZER_PIN >= 0) pinMode(BUZZER_PIN, OUTPUT);
  delay(800);

  // NVS: лічильник запусків (доводить, що пам'ять переживає вимкнення)
  prefs.begin("mars", false);
  uint32_t boots = prefs.getUInt("boots", 0) + 1;
  prefs.putUInt("boots", boots);

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();

  String mac = WiFi.macAddress();            // AA:BB:CC:DD:EE:FF
  String name = "MARS-" + mac.substring(12, 14) + mac.substring(15, 17);
  BLEDevice::init(name.c_str());
  srv = BLEDevice::createServer();
  srv->setCallbacks(new SrvCb());
  BLEService* svc = srv->createService(SVC_UUID);
  chSt = svc->createCharacteristic(CHR_STATE, BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
  chSt->addDescriptor(new BLE2902());
  chSt->setValue("-");
  svc->start();
  BLEAdvertising* adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SVC_UUID);
  adv->setScanResponse(true);
  BLEDevice::startAdvertising();

  Serial.printf("\nМ.А.Р.С. датчик %s, запуск №%u\n", name.c_str(), boots);
  if (SIGNAL) { beep(80, 1800); delay(120); beep(80, 2400); }
}

// маяки сидять на каналі 1 (див. CHANNEL у mars_anomaly) — скануємо лише його: ~0,15 с замість ~1,2 с
const uint8_t BEACON_CH = 1;
const int SMOOTH = 2;                     // скільки останніх вимірів усереднювати (1 = без згладжування, 3 = спокійніше)
int   hist[3] = {-999, -999, -999};      // останні виміри
char  hT = 0; uint8_t hL = 0, hID = 0;
unsigned long nextBlink = 0, blinkOff = 0;

void loop() {
  int n = WiFi.scanNetworks(false, true, false, 150, BEACON_CH);
  int best = -999; char bt = 0; uint8_t bl = 0, bid = 0;
  for (int i = 0; i < n; i++) {
    uint8_t* b = WiFi.BSSID(i);
    if (b && b[0] == 0x02 && b[1] == 0x4D && b[2] == 0x41) {
      int r = WiFi.RSSI(i);
      if (r > best) { best = r; bt = (char)b[3]; bl = b[4]; bid = b[5]; }
    }
  }
  WiFi.scanDelete();
  hist[2] = hist[1]; hist[1] = hist[0]; hist[0] = bt ? best : -999;
  if (bt) { hT = bt; hL = bl; hID = bid; }

  // згладжування: середнє по тих з останніх 3 вимірів, де маяк був; якщо SMOOTH разів поспіль нема — «-»
  int sum = 0, cnt = 0; for (int k = 0; k < SMOOTH; k++) if (hist[k] > -999) { sum += hist[k]; cnt++; }
  int avg = cnt ? sum / cnt : -999;

  String msg;
  if (cnt) { char buf[40]; snprintf(buf, sizeof buf, "%c|%u|%u|%d", hT, hL, hID, avg); msg = buf; }
  else msg = "-";

  chSt->setValue(msg.c_str());
  if (conn) chSt->notify();
  if (msg != lastMsg) { lastMsg = msg; Serial.println(cnt ? "маяк: " + msg : String("маяків не чути")); }

  // сигналізація світлодіодом/пищалкою вимкнена (КПК сигналізує сам). Увімкнути: SIGNAL = true
  if (SIGNAL) {
    unsigned long now = millis();
    if (cnt && avg >= RSSI_IN) {
      int period = avg >= RSSI_NEAR ? 150 : map(avg, RSSI_IN, RSSI_NEAR, 700, 150);
      if (now >= nextBlink) { led(true); beep(20); delay(25); led(false); nextBlink = now + period; }
    } else if (now >= nextBlink) { led(true); delay(15); led(false); nextBlink = now + 1500; }
  }
}
