// М.А.Р.С. — датчик гравця (КПК), версія 0.7.
// Робить три речі:
//  1) безперервно сканує Wi-Fi (канал 1) і шукає маяки з BSSID 02:4D:41:тип:рівень:номер;
//  2) сигналізує: світлодіод і (якщо підключена) пищалка частішають, коли маяк ближче;
//  3) віддає знайдений маяк телефону по Bluetooth (BLE GATT), щоб КПК його бачив.
// 4) ПИЩАЛКА (пасивна, GPIO3): звуки зон і викиду працюють без телефону, в окремій задачі (на затримку вимірів не впливає).
// 5) КОНТРОЛЕР (тип P): його хвиля йде в телефон окремим повідомленням «P|рівень|номер|rssi» і не заступає аномалії, радіацію й бази.
// 6) ПАМ'ЯТЬ ЗОН (0.7): щосекунди записує зону в пам'ять, до 6 годин. Якщо телефон спав, КПК забирає запис і дораховує шкоду (zlog.h).
// Повної ігрової логіки (здоров'я, радіація, відрахунок викиду) тут ще немає — це наступний крок.
#include <WiFi.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include <Preferences.h>
#include "zlog.h"

// ---- налаштування ----
const int LED_PIN    = 8;     // синій світлодіод SuperMini (світиться при LOW)
const int BUZZER_PIN = 3;     // пищалка (необов'язково): + на GPIO3, другий контакт на G
const int RSSI_IN    = -78;   // сильніше за це значення (в dBm) — ти «в зоні» маяка
const int RSSI_NEAR  = -50;   // дуже близько
// ----------------------

#define SVC_UUID   "4d415253-0001-4000-8000-00805f9b34fb"
#define CHR_CFG    "4d415253-0003-4000-8000-00805f9b34fb"  // запис з КПК: пороги ("C|aW|aM|aN|rW|rM|rS") і розклад викидів ("E|с,т;с,т")
#define CHR_HIST   "4d415253-0004-4000-8000-00805f9b34fb"  // читання: пам'ять зон. Спершу КПК пише в CHR_CFG "H|секунд|частина", тоді читає звідси
#define CHR_STATE  "4d415253-0002-4000-8000-00805f9b34fb"  // читання + сповіщення: "тип|рівень|номер|rssi"

BLEServer*         srv   = nullptr;
BLECharacteristic* chSt  = nullptr;
BLECharacteristic* chHs  = nullptr;
bool               conn  = false;
Preferences        prefs;
String             lastMsg = "-";

class SrvCb : public BLEServerCallbacks {
  void onConnect(BLEServer*)    override { conn = true; }
  void onDisconnect(BLEServer*) override { conn = false; BLEDevice::startAdvertising(); }
};

// ---- пороги зон (dBm, уже з урахуванням чутливості КПК); зберігаються в пам'яті датчика ----
// за замовчуванням = стандартні пороги гри + чутливість КПК −17
volatile int TH[6] = {-89, -72, -59, -89, -77, -65};   // aW aM aN rW rM rS
volatile int BASE_TH = -82;   // поріг бази/укриття (приходить з КПК разом з порогами): сигнал не слабший за це ⇒ база ВАЖЛИВІША за аномалію й радіацію
// ---- розклад викидів: час старту (millis) і тривалість, мс ----
struct Emi { unsigned long start; unsigned long dur; bool on; };
Emi emi[8];
volatile int zoneSnd = 0;     // 0 тихо; 1 rW, 2 aW, 3 rM, 4 aM, 5 rS, 6 aN (чим більше — тим небезпечніше)

class CfgCb : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* c) override {
    String v = c->getValue().c_str();
    if (v.startsWith("C|")) {
      int t[7], k = 0, p = 2;
      while (k < 7 && p <= (int)v.length()) { int q = v.indexOf('|', p); if (q < 0) q = v.length(); t[k++] = v.substring(p, q).toInt(); p = q + 1; }
      if (k >= 6) { for (int i = 0; i < 6; i++) TH[i] = t[i]; prefs.putBytes("th", t, sizeof(int) * 6); }
      if (k == 7) { BASE_TH = t[6]; prefs.putInt("bth", t[6]); }
    } else if (v.startsWith("H|")) {
      int q = v.indexOf('|', 2); if (q < 0 || !chHs) return;
      static char out[220]; zlAsk(v.substring(2, q).toInt(), v.substring(q + 1).toInt(), out, sizeof out);
      chHs->setValue(out);
    } else if (v.startsWith("E|")) {
      Emi n[8]; int k = 0, p = 2; unsigned long now = millis();
      while (k < 8 && p < (int)v.length()) {
        int q = v.indexOf(';', p); if (q < 0) q = v.length();
        String it = v.substring(p, q); int cm = it.indexOf(',');
        if (cm > 0) { long s = it.substring(0, cm).toInt(), d = it.substring(cm + 1).toInt(); n[k].start = now + (unsigned long)(s * 1000L); n[k].dur = d * 1000UL; n[k].on = true; k++; }
        p = q + 1;
      }
      for (int i = 0; i < 8; i++) { if (i < k) emi[i] = n[i]; else emi[i].on = false; }
    }
  }
};

// ---- пищалка: окрема задача, жодних delay() у loop ----
void tn(int hz) { if (BUZZER_PIN < 0) return; if (hz > 0) ledcWriteTone(BUZZER_PIN, hz); else ledcWriteTone(BUZZER_PIN, 0); }
int emiState() {   // 0 нема, 1 попередження (5 хв до), 2 викид іде
  unsigned long now = millis(); int st = 0;
  for (int i = 0; i < 8; i++) if (emi[i].on) {
    long toStart = (long)(emi[i].start - now);
    if (toStart > 0 && toStart <= 300000L) { if (st < 1) st = 1; }
    else if (toStart <= 0 && (unsigned long)(now - emi[i].start) < emi[i].dur) st = 2;
  }
  return st;
}
void buzzTask(void*) {
  int lastMode = -1; unsigned long t0 = 0, nextClick = 0; bool clickOn = false; unsigned long clickEnd = 0;
  for (;;) {
    unsigned long now = millis();
    int es = emiState(), z = zoneSnd;
    int mode = es == 2 ? 100 : (z > 0 ? z : (es == 1 ? 50 : 0));   // викид важливіший за все, потім зони, потім попередження
    if (mode != lastMode) { lastMode = mode; t0 = now; nextClick = now; clickOn = false; tn(0); }
    unsigned long t = now - t0; int hz = 0;
    switch (mode) {
      case 100: { unsigned long ph = t % 1600; int up = ph < 800 ? ph : 1600 - ph; hz = 2000 + up * 2000 / 800; break; }   // сирена 2000↔4000 Гц (резонанс зумера 4 кГц)
      case 50:  { unsigned long ph = t % 10000; hz = (ph < 600 || (ph > 1000 && ph < 1600)) ? 1800 : 0; break; }          // два довгі (нижчі): до викиду <5 хв
      case 6:   { unsigned long ph = t % 140; hz = ph < 70 ? 4000 : 0; break; }                                         // аномалія впритул: швидкий високий писк
      case 4:   { unsigned long ph = t % 900; hz = (ph < 80 || (ph >= 160 && ph < 240)) ? 3500 : 0; break; }            // аномалія середня: подвійний
      case 2:   { unsigned long ph = t % 1500; hz = ph < 80 ? 3000 : 0; break; }                                        // аномалія слабка: одиночний
      case 1: case 3: case 5: {                                                                                         // радіація: «клацання» 2,2 кГц, частота росте
        int avgGap = mode == 5 ? 90 : mode == 3 ? 300 : 800;
        if (!clickOn && now >= nextClick) { clickOn = true; clickEnd = now + 14; nextClick = now + avgGap / 2 + (esp_random() % avgGap); }
        if (clickOn && now >= clickEnd) clickOn = false;
        hz = clickOn ? 2200 : 0; break; }
    }
    tn(hz);
    vTaskDelay(pdMS_TO_TICKS(8));
  }
}
void beep(int ms, int hz = 2400) { if (BUZZER_PIN >= 0) { tn(hz); delay(ms); tn(0); } }
void led(bool on) { digitalWrite(LED_PIN, on ? LOW : HIGH); }

const bool    SIGNAL = false;   // true = блимати/пищати біля маяка
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT); led(false);
  if (BUZZER_PIN >= 0) ledcAttach(BUZZER_PIN, 2000, 8);
  for (int i = 0; i < 8; i++) emi[i].on = false;
  delay(800);

  // NVS: лічильник запусків (доводить, що пам'ять переживає вимкнення)
  prefs.begin("mars", false);
  uint32_t boots = prefs.getUInt("boots", 0) + 1;
  prefs.putUInt("boots", boots);
  { int t[6]; if (prefs.getBytes("th", t, sizeof t) == sizeof t) for (int i = 0; i < 6; i++) TH[i] = t[i]; BASE_TH = prefs.getInt("bth", BASE_TH); }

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
  BLECharacteristic* chCfg = svc->createCharacteristic(CHR_CFG, BLECharacteristic::PROPERTY_WRITE);
  chCfg->setCallbacks(new CfgCb());
  chHs = svc->createCharacteristic(CHR_HIST, BLECharacteristic::PROPERTY_READ);
  chHs->setValue("");
  svc->start();
  BLEAdvertising* adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SVC_UUID);
  adv->setScanResponse(true);
  BLEDevice::startAdvertising();

  Serial.printf("\nМ.А.Р.С. датчик %s, запуск №%u\n", name.c_str(), boots);
  beep(70, 2500); delay(60); beep(70, 3500);            // сигнал «датчик увімкнено»
  xTaskCreate(buzzTask, "buzz", 3072, nullptr, 1, nullptr);
}

// маяки сидять на каналі 1 (див. CHANNEL у mars_anomaly) — скануємо лише його: ~0,15 с замість ~1,2 с
const uint8_t BEACON_CH = 1;
const int SMOOTH = 1;                     // скільки останніх вимірів усереднювати (1 = без згладжування: найшвидше, але на межі зона може стрибати)
int   hist[3] = {-999, -999, -999};      // останні виміри
char  hT = 0; uint8_t hL = 0, hID = 0;
unsigned long nextBlink = 0, blinkOff = 0;

// зони для пищалки: згладжування як у КПК; «впритул» аномалії — лише після 2 підряд
int hA[3] = {-999, -999, -999}, hR[3] = {-999, -999, -999}; int nearCnt = 0;
int avgOf(int* h) { int sum = 0, c = 0; for (int k = 0; k < SMOOTH; k++) if (h[k] > -999) { sum += h[k]; c++; } return c ? sum / c : -999; }
void updZones(int a, int r) {
  hA[2] = hA[1]; hA[1] = hA[0]; hA[0] = a; hR[2] = hR[1]; hR[1] = hR[0]; hR[0] = r;
  int A = avgOf(hA), R = avgOf(hR), za = 0, zr = 0;
  if (A > -999) za = A >= TH[2] ? 6 : A >= TH[1] ? 4 : A >= TH[0] ? 2 : 0;
  if (R > -999) zr = R >= TH[5] ? 5 : R >= TH[4] ? 3 : R >= TH[3] ? 1 : 0;
  if (za == 6) { if (++nearCnt < 2) za = 4; } else nearCnt = 0;
  zoneSnd = za > zr ? za : zr;
}

void loop() {
  int n = WiFi.scanNetworks(false, true, false, 150, BEACON_CH);
  int best = -999; char bt = 0; uint8_t bl = 0, bid = 0; int bestA = -999, bestR = -999;
  int bestB = -999; char btB = 0; uint8_t blB = 0, bidB = 0;
  for (int i = 0; i < n; i++) {
    uint8_t* b = WiFi.BSSID(i);
    if (b && b[0] == 0x02 && b[1] == 0x4D && b[2] == 0x41) {
      int r = WiFi.RSSI(i);
      if (b[3] == 'P') {            // хвиля контролера: годиться будь-яка сила сигналу, тому дальність максимальна
        char pb[24]; snprintf(pb, sizeof pb, "P|%u|%u|%d", b[4], b[5], r);
        zlHit(b[5], millis());
        Serial.printf("псі-удар: %s\n", pb);
        if (conn) { chSt->setValue(pb); chSt->notify(); delay(4); }
        continue;
      }
      if (b[3] == 'A' && r > bestA) bestA = r;
      if (b[3] == 'R' && r > bestR) bestR = r;
      if ((b[3] == 'B' || b[3] == 'S') && r > bestB) { bestB = r; btB = (char)b[3]; blB = b[4]; bidB = b[5]; }
      if (r > best) { best = r; bt = (char)b[3]; bl = b[4]; bid = b[5]; }
    }
  }
  WiFi.scanDelete();
  // База важливіша за аномалію й радіацію: якщо база близько — звітуємо саме її і глушимо звуки аномалії/радіації
  if (bestB >= BASE_TH) { best = bestB; bt = btB; bl = blB; bid = bidB; bestA = -999; bestR = -999; }
  updZones(bestA, bestR);
  static char prevT = 0; if (bt && prevT && bt != prevT) { hist[0] = hist[1] = hist[2] = -999; } if (bt) prevT = bt;   // змінився тип маяка — не змішуємо старі виміри
  hist[2] = hist[1]; hist[1] = hist[0]; hist[0] = bt ? best : -999;
  if (bt) { hT = bt; hL = bl; hID = bid; }

  // згладжування: середнє по тих з останніх 3 вимірів, де маяк був; якщо SMOOTH разів поспіль нема — «-»
  int sum = 0, cnt = 0; for (int k = 0; k < SMOOTH; k++) if (hist[k] > -999) { sum += hist[k]; cnt++; }
  int avg = cnt ? sum / cnt : -999;

  String msg;
  if (cnt) { char buf[40]; snprintf(buf, sizeof buf, "%c|%u|%u|%d", hT, hL, hID, avg); msg = buf; }
  else msg = "-";

  zlPut(cnt > 0, cnt ? zlZone(hT, hL, avg, TH, BASE_TH) : 0, millis());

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
