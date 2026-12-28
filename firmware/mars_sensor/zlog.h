// Пам'ять зон: датчик щосекунди записує, де був гравець. Коли телефон спав, КПК забирає запис і дораховує шкоду секунда за секундою.
// Байт = код зони (0…12) + 0x80, якщо в цю секунду вдарила хвиля контролера. Коди ті самі, що в КПК (HIST_Z у link/history.js).
// Живе в оперативній пам'яті: після вимкнення датчика запис починається наново.
#pragma once
#include <stdint.h>
#include <stdio.h>
#include <string.h>

const uint32_t ZL_SIZE = 21600;          // 6 годин
static uint8_t zl[ZL_SIZE];
static volatile uint32_t zlN = 0;        // скільки секунд записано від увімкнення
static uint8_t  zlCur = 0;               // зона просто зараз
static uint32_t zlSeen = 0;              // коли востаннє чули маячок, мс
static uint8_t  zlNear = 0;
static bool     zlWave = false;

// 0 чисто; 1 рад. слабка, 2 рад. середня, 3 рад. центр; 4 аном. слабка, 5 аном. середня, 6 аном. впритул; 7 укриття; 8…12 бази 1…5
static uint8_t zlZone(char t, int lvl, int r, const volatile int* th, int base) {   // th: aW aM aN rW rM rS
  uint8_t z = 0;
  if (t == 'A') z = r >= th[2] ? 6 : r >= th[1] ? 5 : r >= th[0] ? 4 : 0;
  else if (t == 'R') z = r >= th[5] ? 3 : r >= th[4] ? 2 : r >= th[3] ? 1 : 0;
  else if (t == 'B') z = r >= base && lvl >= 1 && lvl <= 5 ? 7 + lvl : 0;
  else if (t == 'S') z = r >= base ? 7 : 0;
  if (z == 6) { if (zlNear < 2) zlNear++; if (zlNear < 2) z = 5; } else zlNear = 0;   // «впритул» — лише після двох вимірів поспіль, як у КПК
  return z;
}
// після кожного виміру: heard — чи чути маячок; без сигналу зона тримається 2 с, як у КПК
static void zlPut(bool heard, uint8_t z, uint32_t now) {
  if (heard) { zlCur = z; zlSeen = now; }
  else { zlNear = 0; if (now - zlSeen > 2000) zlCur = 0; }
  while (zlN < now / 1000) { zl[zlN % ZL_SIZE] = zlCur | (zlWave ? 0x80 : 0); zlWave = false; zlN = zlN + 1; }
}
// хвиля контролера: маячок чути 2 с, повтори того самого номера 6 с не рахуються
static void zlHit(uint8_t id, uint32_t now) {
  static uint32_t at[256]; static bool was[256];
  if (was[id] && now - at[id] < 6000) return;
  was[id] = true; at[id] = now; zlWave = true;
}
// відповідь на запит «H|секунд|частина»: «частина|чи є ще|код:секунд;код:секунд;…», від найдавнішого до теперішнього
static void zlAsk(uint32_t sec, uint16_t part, char* out, size_t cap) {
  static uint32_t pos = 0, prev = 0, end = 0; static uint16_t last = 0;
  if (part == 0) {
    end = zlN; uint32_t have = end < ZL_SIZE - 60 ? end : ZL_SIZE - 60;   // 60 с запасу: доки КПК читає, запис триває
    pos = end - (sec < have ? sec : have);
  } else if (part == last) pos = prev;                                    // КПК перепитав ту саму частину
  prev = pos; last = part;
  size_t n = 0; char body[200]; body[0] = 0;
  while (pos < end) {
    uint8_t v = zl[pos % ZL_SIZE]; uint32_t q = pos;
    while (q < end && zl[q % ZL_SIZE] == v) q++;
    char it[16]; int k = snprintf(it, sizeof it, "%u:%lu;", v, (unsigned long)(q - pos));
    if (n + k > 180) break;
    memcpy(body + n, it, k + 1); n += k; pos = q;
  }
  snprintf(out, cap, "%u|%d|%s", part, pos < end ? 1 : 0, body);
}
