// Last Edited on 2024/09/08
// Version 1.4.2

// To work in ESP32, comment out the line number 52 in the library SBB.cpp  => // Wire.setClockStretchLimit(35000); // Not available for ESP32

#include <WiFi.h>              // ESP32 WiFi library
#include <HTTPClient.h>         // ESP32 HTTP client library
#include "secrets.h"            // File to save credential data like wifi ssid password etc.
#include <SBS.h>                // Smart Battery System library. https://github.com/teliot/SBS 

// For Battery
#define BATTERY_ADDRESS 0x0B
#define BATTERY_SCL 22          // ESP32 GPIO pin for SCL (adjust based on your setup)
#define BATTERY_SDA 21          // ESP32 GPIO pin for SDA (adjust based on your setup)
SBS battery = SBS(BATTERY_ADDRESS, BATTERY_SDA, BATTERY_SCL);

// Variables for wifi connection (Do not change here, change in secret.h header file)
char ssid[] = SECRET_SSID;     // your network SSID (name)
char pass[] = SECRET_PASS;     // your network password

int Status, lastStatus = 50;
const int InPin = 13;          // Change D7 to GPIO 13
int k = 0;
const int LED_01 = 16;   // Led Output pin, it glows when the wifi connection is stablished.


void setup() {
  Serial.begin(115200);
  pinMode(LED_01, OUTPUT);
}

void loop() {
  connectToWiFi();
  Status = digitalRead(InPin);
  if (Status != lastStatus) {
    lastStatus = ReadLastStatus();
    if (Status != lastStatus) {
      Serial.println("*********************************");
      Serial.println("Electricity Status Changed.");
      updateStatus();
      lastStatus = Status;
      Serial.println("*********************************");
    }
  }
  k++;
  delay(1000);
  if (k % 20 == 0) {
    BatteryRegisters();
  }
}

void connectToWiFi() {
  // Connect or reconnect to WiFi
  if (WiFi.status() != WL_CONNECTED) {
    digitalWrite(LED_01, HIGH);
    Serial.print("\nAttempting to connect to SSID: ");
    Serial.println(SECRET_SSID);
    WiFi.begin(ssid, pass);  // Connect to WPA/WPA2 network
    while (WiFi.status() != WL_CONNECTED) {
      Serial.print(".");
      delay(2000);
    }
    Serial.println("\nConnected To Wifi.");
    digitalWrite(LED_01, LOW);
    Serial.println(WiFi.localIP());
  }
}

void updateStatus() {
  if (WiFi.status() == WL_CONNECTED) {
    WiFiClient client;
    HTTPClient http;
    // configure target server and url
    http.begin(client, "http://tansenelectricityinfo.glitch.me/esp"); // HTTP
    http.addHeader("Content-Type", "application/json");

    // start connection and send HTTP header and body
    int httpCode = Status ? http.POST("{\"status\":\"online\"}") : http.POST("{\"status\":\"offline\"}");

    // httpCode will be negative on error
    if (httpCode > 0) {
      if (httpCode == HTTP_CODE_OK) {
        Serial.println("Status Update Success");
      }
    } else {
      Serial.printf("[HTTP] POST... failed, error: %s\n", http.errorToString(httpCode).c_str());
    }
    http.end();
  }
  delay(1000);
}

void BatteryRegisters() {
  int setValue, w;
  float values[8];
  String textToSend = "";

  for (int i = 1; i < 38; i++) {
    if (battery.commands[i].slaveFunction == "Voltage") {
      setValue = (int)battery.sbsReadInt(battery.commands[i].code);
      values[0] = (float)setValue;
    }
    else if (battery.commands[i].slaveFunction == "Current") {
      setValue = (int)battery.sbsReadInt(battery.commands[i].code);
      values[1] = (float)setValue;
    }
    else if (battery.commands[i].slaveFunction == "RelativeStateOfCharge") {
      setValue = (int)battery.sbsReadInt(battery.commands[i].code);
      values[2] = (float)setValue;
    }
    else if (battery.commands[i].slaveFunction == "AverageTimeToEmpty") {
      setValue = (int)battery.sbsReadInt(battery.commands[i].code);
      values[3] = (float)setValue;
    }
    else if (battery.commands[i].slaveFunction == "RemainingCapacity") {
      setValue = (int)battery.sbsReadInt(battery.commands[i].code);
      values[4] = (float)setValue;
    }
    else if (battery.commands[i].slaveFunction == "Temperature") {
      setValue = (((int)battery.sbsReadInt(battery.commands[i].code) / 10 - 273.15) * 1.8 + 32);
      values[5] = (float)setValue;
    }
    else if (battery.commands[i].slaveFunction == "CycleCount") {
      setValue = (int)battery.sbsReadInt(battery.commands[i].code);
      values[6] = (float)setValue;
    }
    else if (battery.commands[i].slaveFunction == "AverageTimeToFull") {
      setValue = (int)battery.sbsReadInt(battery.commands[i].code);
      values[7] = (float)setValue;
    }
  }
  Serial.println();
  Serial.println("==========================================");
  Serial.print("Voltage: ");
  Serial.println(values[0]);
  Serial.print("Current: ");
  Serial.println(values[1]);
  Serial.print("Charge %: ");
  Serial.println(values[2]);
  Serial.print("Time to Discharge: ");
  Serial.println(values[3]);
  Serial.print("Remaining Capacity: ");
  Serial.println(values[4]);
  Serial.print("Temperature : ");
  Serial.println(values[5]);
  Serial.print("Cycle Count: ");
  Serial.println(values[6]);
  Serial.print("Time to Fullcharge: ");
  Serial.println(values[7]);
  Serial.println("==========================================");

  if (k >= 300) {
    textToSend = "{\"voltage\": {\"value\":" + (String)values[0] + ", \"unit\": \"mV\"},";
    textToSend += "\"current\": {\"value\":" + (String)values[1] + ", \"unit\": \"mA\"},";
    textToSend += "\"charge_percentage\": {\"value\":" + (String)values[2] + ", \"unit\": \"%\"},";
    textToSend += "\"time_to_discharge\": {\"value\":" + (String)values[3] + ", \"unit\": \"min\"},";
    textToSend += "\"remaining_capacity\": {\"value\":" + (String)values[4] + ", \"unit\": \"mAh\"},";
    textToSend += "\"temperature\": {\"value\":" + (String)values[5] + ", \"unit\": \"F\"},";
    textToSend += "\"cycle_count\": {\"value\":" + (String)values[6] + "},";
    textToSend += "\"time_to_fullcharge\": {\"value\":" + (String)values[7] + ", \"unit\": \"min\"}}";
    if ((WiFi.status() == WL_CONNECTED)) {
      WiFiClient client;
      HTTPClient http;
      // configure target server and url
      http.begin(client, "http://tansenelectricityinfo.glitch.me/battery"); // HTTP
      http.addHeader("Content-Type", "application/json");

      Serial.println("Posting Battery Info...");
      // start connection and send HTTP header and body
      int httpCode = http.POST(textToSend);

      // httpCode will be negative on error
      if (httpCode > 0) {
        if (httpCode == HTTP_CODE_OK) {
          Serial.println("Success");
        }
      } else {
        Serial.printf("[HTTP] POST... failed, error: %s\n", http.errorToString(httpCode).c_str());
      }
      http.end();
    }
    k = 0;
  }
}

int ReadLastStatus() {
  Serial.println("YES");
  int lState;
  if ((WiFi.status() == WL_CONNECTED)) {
    WiFiClient client;
    HTTPClient http;
    // configure target server and url
    http.begin("http://tansenelectricityinfo.glitch.me/get-current-status"); // HTTP
    //http.addHeader("Content-Type", "application/json");

    Serial.println("Reading Last State...");
    // start connection and send HTTP header and body
    int httpCode = http.GET();
    if (httpCode > 0) {
      if (httpCode == HTTP_CODE_OK) {
        String payload = http.getString();
        lState = payload.toInt();
      }
    } else {
      Serial.printf("HTTP Error : %s\n", http.errorToString(httpCode).c_str());
    }
    Serial.println(lState ? "Last State Online" : "Last State Offline");
  }
  return lState;
}
