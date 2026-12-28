// М.А.Р.С. — КОНТРОЛЕР. ESP32-C3 SuperMini, носить той, хто грає мутанта.
// Раз на 10 с «б'є» пси-хвилею: на 2 с піднімає приховану Wi-Fi-точку з BSSID 02:4D:41:'P':рівень:номер.
// Датчик гравця, який почув хвилю, передає її в КПК, а КПК знімає здоров'я й кричить.
// Світлодіод горить, поки йде удар: так контролер знає свій ритм.
#include <WiFi.h>
#include <esp_wifi.h>

// ---- налаштування ----
#ifndef BEACON_ID
#define BEACON_ID 1
#endif
const uint8_t  LEVEL     = 1;
const uint8_t  ID        = BEACON_ID;   // два контролери на полі: дай їм різні номери
const uint32_t PERIOD_MS = 10000;       // удар раз на 10 с
const uint32_t PULSE_MS  = 2000;        // скільки триває хвиля. Коротше не варто: здалеку датчик може її пропустити
const int      CHANNEL   = 1;           // датчики слухають лише канал 1
const int      LED_PIN   = 8;           // синій світлодіод SuperMini (світиться при LOW)
// ----------------------

void maxRange() {                       // налаштування скидаються після кожного запуску радіо
  esp_wifi_set_protocol(WIFI_IF_AP, WIFI_PROTOCOL_11B);   // найповільніший і найдальший режим
  esp_wifi_set_max_tx_power(84);        // максимум, який дозволяє плата (≈20 дБм)
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT); digitalWrite(LED_PIN, HIGH);
  delay(800);
  uint8_t mac[6] = {0x02, 0x4D, 0x41, (uint8_t)'P', LEVEL, ID};
  WiFi.mode(WIFI_AP);
  esp_err_t e = esp_wifi_set_mac(WIFI_IF_AP, mac);
  bool ok = WiFi.softAP("m", nullptr, CHANNEL, 1, 1);     // прихована, без клієнтів
  maxRange();
  int8_t p = 0; esp_wifi_get_max_tx_power(&p);
  Serial.printf("\nМ.А.Р.С. контролер №%u: MAC %s, точка %s, потужність %.1f дБм, BSSID %s\n", ID, e == ESP_OK ? "OK" : "ПОМИЛКА", ok ? "OK" : "ПОМИЛКА", p / 4.0, WiFi.softAPmacAddress().c_str());
  esp_wifi_stop();
}

void loop() {
  uint32_t t0 = millis();
  esp_err_t e = esp_wifi_start(); maxRange();
  digitalWrite(LED_PIN, LOW);
  Serial.println(e == ESP_OK ? "пси-удар" : "ПОМИЛКА запуску радіо");
  delay(PULSE_MS);
  esp_wifi_stop();
  digitalWrite(LED_PIN, HIGH);
  while (millis() - t0 < PERIOD_MS) delay(10);
}
