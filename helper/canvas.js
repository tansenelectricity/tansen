const { createCanvas, registerFont } = require("canvas");
const { formatTime, pairData } = require("./functions");

// Fonts
registerFont("./public/fonts/Poppins-Bold.ttf", { family: "Poppins Bold" });
registerFont("./public/fonts/Poppins-Regular.ttf", {
  family: "Poppins Regular",
});

// Dummy data
let data1 = [
  {
    created_at: new Date("2020-10-02T11:28:10.736Z"),
    status: "offline",
  },
  {
    created_at: new Date("2020-10-02T11:42:23.618Z"),
    status: "online",
  },
  {
    created_at: new Date("2020-10-02T15:11:21.752Z"),
    status: "offline",
  },
  {
    created_at: new Date("2020-10-02T15:30:53.577Z"),
    status: "online",
  },
  {
    created_at: new Date("2020-10-02T16:54:25.265Z"),
    status: "offline",
  },
];

function createImage(data) {
  data.forEach((item) => {
    if (item.online) item.online = new Date(item.online);
    if (item.offline) item.offline = new Date(item.offline);
    else
      item.offline = new Date(+new Date(item.online.toString().substr(4, 11)));
  });
  // let data = convertData(data1);
  let date = new Date(new Date().valueOf() + 20700000);
  let dataLength = data.length;
  let width = 920;
  let totalOutage = 0;
  let yCursor;

  let color = {
    bg: "#ffffff", // Background color
    primary: "#0000ff20", // backgroound of each row
    secondary: "#ffffff", // Color of title bar
    text: "#000000", // Color of text
    textSecondary: "#00000070", // Color of text
  };

  let padding = {
    x: width * 0.12,
    y: width * 0.16,
    text: width * 0.04,
    gap: width * 0.01,
  };

  let text = {
    h1: width * 0.05,
    h2: width * 0.03,
    h3: width * 0.025,
    h4: width * 0.015,
  };

  let height =
    2 * padding.y +
    text.h1 +
    padding.gap +
    text.h3 +
    padding.gap +
    width * 0.07 * (dataLength + 2) +
    width * 0.01 +
    padding.gap +
    text.h3 +
    padding.gap * 2;

  let canvas = createCanvas(width, height);
  let ctx = canvas.getContext("2d");

  // Create container
  ctx.fillStyle = color.bg;
  ctx.fillRect(0, 0, width, height);

  // Inner Boarder
  ctx.strokeStyle = "#0000ff20";
  ctx.lineWidth = 2;
  ctx.strokeRect(50, 50, width - 100, height - 100);

  // Write heading text
  ctx.fillStyle = color.text;
  yCursor = padding.y - padding.gap;
  ctx.font = `${text.h1}px "Poppins Bold"`;
  // ctx.textAlign = "center";
  ctx.fillText("Electricity Outage Log", padding.x, yCursor);
  yCursor += text.h1 + 2 * padding.gap;
  ctx.font = `${text.h3}px "Poppins Regular"`;
  ctx.textAlign = "left";
  ctx.fillText("Area: Silekhan Tole, Tansen", padding.x, yCursor);
  ctx.textAlign = "right";
  ctx.fillText(
    `Date: ${date.toString().substr(4, 11)}`,
    // toLocaleString("en-US", {
    //   timeZone: "Asia/Kathmandu",
    //   dateStyle: "medium",
    //   timeStyle: "short"
    // })}`,
    width - padding.x,
    yCursor
  );
  yCursor += text.h3;

  // Table title
  ctx.fillStyle = "#7f7fff";
  ctx.fillRect(padding.x, yCursor, width - 2 * padding.x, width * 0.06);
  ctx.fillStyle = color.secondary;
  ctx.font = `${text.h3}px "Poppins Bold"`;
  ctx.textAlign = "left";
  ctx.fillText(
    "Offline Since",
    padding.x + padding.text,
    yCursor + width * 0.04
  );
  ctx.textAlign = "center";
  ctx.fillText("Offline Till", width / 2, yCursor + width * 0.04);
  ctx.textAlign = "right";
  ctx.fillText(
    "Outage(h:m)",
    width - padding.x - padding.text,
    yCursor + width * 0.04
  );
  yCursor += width * 0.07;

  // Table rows
  data.forEach((item, i) => {
    if (i === 0 && !item.offline) {
      return;
    }

    if (i == dataLength - 1 && !item.online) {
      item.online = date;
    }

    // let online = item.online ? item.online : date;
    let outage = (item.online - item.offline) / 1000;
    totalOutage += outage;

    outage = formatTime(outage);

    ctx.font = `${text.h2}px`;
    ctx.fillStyle = color.primary;
    ctx.fillRect(padding.x, yCursor, width - 2 * padding.x, width * 0.06);
    ctx.fillStyle = color.text;
    ctx.font = `${text.h3}px "Poppins Regular"`;
    ctx.textAlign = "left";
    ctx.fillText(
      i === 0 && item.offline.toString().substr(16, 8) == "00:00:00"
        ? "Yesterday"
        : item.offline.toString().substr(16, 5),
      padding.x + padding.text,
      yCursor + width * 0.04
    );
    ctx.textAlign = "center";
    ctx.fillText(
      item.online == date
        ? "Till Now"
        : item.online.toString().substr(16, 8) == "23:59:59"
        ? "Next Day"
        : item.online.toString().substr(16, 5),
      width / 2,
      yCursor + width * 0.04
    );
    ctx.textAlign = "right";
    ctx.fillText(
      outage,
      width - padding.x - padding.text,
      yCursor + width * 0.04
    );
    yCursor += width * 0.07;
  });

  ctx.fillStyle = "#0000ff60";
  ctx.fillRect(padding.x, yCursor, width - 2 * padding.x, width * 0.06);
  ctx.fillStyle = color.secondary;
  ctx.textAlign = "left";
  ctx.fillText(
    "Total Outage",
    padding.x + padding.text,
    yCursor + width * 0.04
  );
  ctx.textAlign = "right";
  ctx.fillText(
    formatTime(totalOutage),
    width - padding.x - padding.text,
    yCursor + width * 0.04
  );
  yCursor += width * 0.07 + 1.5 * padding.gap;

  // Timestamp
  ctx.fillStyle = color.textSecondary;
  ctx.font = `${text.h4}px "Poppins Regular"`;
  ctx.textAlign = "right";
  ctx.fillText(
    `As on: ${date.toLocaleString("en-US", {
      timeZone: "UTC",
      dateStyle: "medium",
      timeStyle: "short",
    })}`,
    width - padding.x,
    yCursor
  );

  yCursor += width * 0.07;

  // Footer
  ctx.fillStyle = color.text;
  ctx.font = `${text.h3}px "Poppins Regular"`;
  ctx.textAlign = "center";
  ctx.fillText(
    "For more info visit: tansenelectricityinfo.glitch.me",
    width / 2,
    yCursor
  );
  yCursor += text.h3 + padding.gap * 2;
  ctx.fillText("Like us on: fb.com/tansenelectricityinfo", width / 2, yCursor);

  return canvas;
}

module.exports = createImage;
