// QMI8658A 6-axis IMU — minimal register-level I2C driver (accel only).
// Replaces the GY-521 / MPU6050 module + Adafruit library in v2 hardware:
// the genuine MPU-6050 chip is obsolete and ~$19-22, the QMI8658A is a
// current LCSC part (~$2) that does the same shake/tilt job.
// Datasheet: QST QMI8658A Rev 1.0. SA0 tied to GND on the carrier PCB,
// so the I2C address is 0x6B. Keep the copy in firmware/hardware_test/
// in sync with this file.
#pragma once
#include <Wire.h>
#include <math.h>

class QMI8658 {
public:
  static constexpr uint8_t ADDR = 0x6B;  // SA0 = GND (0x6A if SA0 high/float)

  // Call after Wire.begin(sda, scl). Returns true if WHO_AM_I reads 0x05.
  bool begin() {
    uint8_t who = 0;
    if (!readReg(0x00, who) || who != 0x05) return false;  // WHO_AM_I
    // CTRL1: address auto-increment on, little-endian data, INT pins high-Z
    if (!writeReg(0x02, 0x40)) return false;
    // CTRL2: accel +/-8g (aFS=010), ODR 125Hz accel-only (aODR=0110)
    if (!writeReg(0x03, 0x26)) return false;
    // CTRL5: accel low-pass on, mode 11 (13.37% of ODR ~= 17Hz, close to
    // the old MPU6050 21Hz filter the mood thresholds were tuned against)
    if (!writeReg(0x06, 0x07)) return false;
    // CTRL7: accelerometer on, gyroscope off (firmware never used gyro;
    // leaving it off saves ~0.7mA)
    if (!writeReg(0x08, 0x01)) return false;
    delay(20);  // first samples settle
    return true;
  }

  // Acceleration in m/s^2. Axis signs: the chip sits on the back of the
  // carrier PCB. Shake uses magnitude and tilt uses change-from-rest, so
  // only the eye look direction depends on signs — flip a sign here after
  // the first hardware test if the eyes look the wrong way when tilted.
  bool readAccel(float &x, float &y, float &z) {
    uint8_t b[6];
    if (!readRegs(0x35, b, 6)) return false;  // AX_L..AZ_H
    const float lsbPerG = 4096.0f;            // +/-8g range
    x = (int16_t)(b[0] | (b[1] << 8)) / lsbPerG * 9.80665f;
    y = (int16_t)(b[2] | (b[3] << 8)) / lsbPerG * 9.80665f;
    z = (int16_t)(b[4] | (b[5] << 8)) / lsbPerG * 9.80665f;
    return true;
  }

private:
  bool writeReg(uint8_t reg, uint8_t val) {
    Wire.beginTransmission(ADDR);
    Wire.write(reg);
    Wire.write(val);
    return Wire.endTransmission() == 0;
  }
  bool readReg(uint8_t reg, uint8_t &val) { return readRegs(reg, &val, 1); }
  bool readRegs(uint8_t reg, uint8_t *buf, uint8_t n) {
    Wire.beginTransmission(ADDR);
    Wire.write(reg);
    if (Wire.endTransmission(false) != 0) return false;
    if (Wire.requestFrom(ADDR, n) != n) return false;
    for (uint8_t i = 0; i < n; i++) buf[i] = Wire.read();
    return true;
  }
};
