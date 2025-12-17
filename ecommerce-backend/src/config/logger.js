// src/config/logger.js
const winston = require("winston");

// Định nghĩa các cấp độ log
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3, // Thêm cấp độ 'http' để ghi log request
  debug: 4,
};

// Định nghĩa màu sắc cho console
const colors = {
  error: "red",
  warn: "yellow",
  info: "green",
  http: "magenta",
  debug: "white",
};
winston.addColors(colors);

// Định dạng (Format)
const format = winston.format.combine(
  // Thêm timestamp
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  // Định dạng cho console (thêm màu sắc)
  winston.format.colorize({ all: true }),
  // Định dạng in ra: [timestamp] level: message
  winston.format.printf(
    (info) => `${info.timestamp} [${info.level}]: ${info.message}`
  )
);

// Nơi "vận chuyển" (Transports) - Tức là log sẽ đi đâu
const transports = [
  // 1. Luôn luôn ghi ra Console
  new winston.transports.Console(),

  // 2. Ghi tất cả lỗi (level 'error') ra file 'error.log'
  new winston.transports.File({
    filename: "logs/error.log",
    level: "error",
  }),

  // 3. Ghi tất cả log (bao gồm 'info', 'warn', 'error') ra file 'all.log'
  new winston.transports.File({ filename: "logs/all.log" }),
];

// Tạo logger
const logger = winston.createLogger({
  level: "debug", // Log tất cả mọi thứ từ 'debug' trở xuống (debug, http, info, warn, error)
  levels,
  format,
  transports,
});

module.exports = logger;
