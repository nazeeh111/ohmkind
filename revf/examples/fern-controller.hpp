// Ohmkind. Portable decision logic only. No output pins, peripherals or power control.
// Call once per 10 ms interval with one unsigned 12-bit ADC code per input.
// true requests the virtual flag. Reset with a new Controller.
#pragma once
#include <array>
#include <cstdint>
struct Controller {
 std::array<bool,2> gate{};
 std::uint16_t count = 0;
 bool sample(const std::array<std::uint16_t,2>& adc) {
  for (auto v: adc) if (v > 4095) { gate = {}; count = 0; return false; }
  gate[0] = gate[0] ? adc[0] < 1392 : adc[0] <= 1229;
  gate[1] = gate[1] ? adc[1] > 1269 : adc[1] >= 1433;
  bool ready = gate[0] && gate[1];
  if (!ready) count = 0; else if (count < 2001) ++count;
  return count >= 16;
 }
};
