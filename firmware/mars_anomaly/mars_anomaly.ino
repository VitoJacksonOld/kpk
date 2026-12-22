// М.А.Р.С. — аномалія (маяк). ESP32-C3 SuperMini.
// Піднімає приховану Wi-Fi-точку, у якій тип/рівень/номер зашиті в BSSID:
//   02:4D:41:<тип>:<рівень>:<номер>
// Датчик на гравці не підключається до неї, а лише чує її в ефірі та міряє силу сигналу.
#include <WiFi.h>
#include <esp_wifi.h>

// ---- налаштування конкретного маяка ----
// Можна задати під час збірки: -DBEACON_TYPE="'B'" -DBEACON_LEVEL=3 -DBEACON_ID=1 (так зібрані бази для прошивальника)
#ifndef BEACON_TYPE
#define BEACON_TYPE 'A'
#endif
#ifndef BEACON_LEVEL
#define BEACON_LEVEL 1
#endif
#ifndef BEACON_ID
#define BEACON_ID 1
#endif
const char    TYPE  = BEACON_TYPE;   // A — аномалія, R — радіація, B — база, S — укриття
const uint8_t LEVEL = BEACON_LEVEL;  // рівень (для баз — номер фракції: 1 Вільні, 2 Бандити, 3 Долг, 4 Воля, 5 МСОП)
const uint8_t ID    = BEACON_ID;     // номер маяка
const int     CHANNEL = 1;   // Wi-Fi канал 1, 6 або 11
// Потужність: менша — менший радіус дії. Для SuperMini 8.5 dBm стабільніше за максимум.
const wifi_power_t TXPOWER = WIFI_POWER_19_5dBm;
// ----------------------------------------

const int LED_PIN = 8;       // синій світлодіод SuperMini (світиться при LOW)

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, HIGH);
  delay(800);

  uint8_t mac[6] = {0x02, 0x4D, 0x41, (uint8_t)TYPE, LEVEL, ID};
  WiFi.mode(WIFI_AP);
  esp_err_t e = esp_wifi_set_mac(WIFI_IF_AP, mac);
  WiFi.setTxPower(TXPOWER);
  // прихована точка: SSID не розсилається, без пароля, без клієнтів
  bool ok = WiFi.softAP("m", nullptr, CHANNEL, 1, 1);

  Serial.printf("\nМ.А.Р.С. маяк: тип=%c рівень=%u номер=%u\n", TYPE, LEVEL, ID);
  Serial.printf("set_mac: %s, softAP: %s\n", e == ESP_OK ? "OK" : "ПОМИЛКА", ok ? "OK" : "ПОМИЛКА");
  Serial.print("BSSID у ефірі: "); Serial.println(WiFi.softAPmacAddress());
}

void loop() {
  // короткий спалах раз на 2 с — «маяк живий»
  digitalWrite(LED_PIN, LOW);  delay(40);
  digitalWrite(LED_PIN, HIGH); delay(1960);
}
