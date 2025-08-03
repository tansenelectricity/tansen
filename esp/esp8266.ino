// Last Edited on 2024/11/21
// Version 1.2.8
// SBS master removed, wakeup function is introduce to wake up the website regularly.
// This code is for ESP8266.
// The Wifi and HTTP client library is no longer available in internet, so backup files are kept in Mega Folder of Janak.
// The files can be downloaded from : https://mega.nz/file/BNwEEbaQ#YFl-P5kq29VzIz3zMj97pUNrVeNx6t4kKWN2Jf-q1Fw

#include <ESP8266WiFi.h>        // https://github.com/ekstrand/ESP8266wifi
#include <ESP8266HTTPClient.h>  // https://github.com/esp8266/Arduino/tree/master/libraries/ESP8266HTTPClient
#include "secrets.h"            // File to save credential data like wifi ssid password etc.

// Variables for wifi connection (Do not change here, change in secret.h header file)
char ssid[] = SECRET_SSID;     // your network SSID (name)
char pass[] = SECRET_PASS;     // your network password

int Status, lastStatus=50;
const int InPin = D7;
int k = 0;

void setup() {
  Serial.begin(115200);
  pinMode(LED_BUILTIN, OUTPUT);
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
    wakeUpWebsite();
  }
}

void connectToWiFi()
{
  // Connect or reconnect to WiFi
  if (WiFi.status() != WL_CONNECTED) {
    digitalWrite(LED_BUILTIN, HIGH);
    Serial.print("\nAttempting to connect to SSID: ");
    Serial.println(SECRET_SSID);
    WiFi.begin(ssid, pass);  // Connect to WPA/WPA2 network. Change this line if using open or WEP network
    while (WiFi.status() != WL_CONNECTED) {
      Serial.print(".");
      delay(2000);
    }
    Serial.println("\nConnected To Wifi.");
    digitalWrite(LED_BUILTIN, LOW);
    Serial.println(WiFi.localIP());
  }
}

void updateStatus()
{
  if ((WiFi.status() == WL_CONNECTED)) {
    WiFiClient client;
    HTTPClient http;
    // configure traget server and url
    http.begin(client, "http://tansenelectricityinfo.glitch.me/esp"); //HTTP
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

void wakeUpWebsite() {
  String textToSend = "";

  if (k >= 60) {
    textToSend = "{\"wakeup\": \"true\"}"; // This is JPT command.
    if ((WiFi.status() == WL_CONNECTED)) {
      WiFiClient client;
      HTTPClient http;
      // configure traged server and url
      http.begin(client, "http://tansenelectricityinfo.glitch.me/wakeup"); //HTTP
      http.addHeader("Content-Type", "application/json");

      Serial.print("Waking Up Website.....");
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
  int lState = 0; // Default state in case of failure
  if (WiFi.status() == WL_CONNECTED) {
    WiFiClient client;
    HTTPClient http;
    // Use the updated begin method with WiFiClient
    http.begin(client, "http://tansenelectricityinfo.glitch.me/get-current-status"); // HTTP

    Serial.println("Reading Last State...");
    // Start connection and send HTTP GET
    int httpcode = http.GET();
    if (httpcode > 0) { // Check if the request was successful
      if (httpcode == HTTP_CODE_OK) {
        String payload = http.getString(); // Get the response payload
        lState = payload.toInt(); // Convert response to integer
      }
    } else {
      Serial.printf("HTTP Error : %s\n", http.errorToString(httpcode).c_str());
    }
    http.end(); // Close the connection
    Serial.println(lState ? "Last State Online" : "Last State Offline");
  } else {
    Serial.println("WiFi not connected, unable to fetch last state.");
  }
  return lState;
}
