import bodyParse from 'body-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import { CronJob } from 'cron';
import oracledb from 'oracledb';
import App from './app.js';
import { incrementRoomsQuantityBy1 } from './src/controllers/data.controller.js';
// --------------- Uncomment the try catch block when testing locally ----------
// Tell node-oracledb where your Oracle Client libraries
// Reference: https://oracle.github.io/node-oracledb/INSTALL.html#instwin
// try {
//   oracledb.initOracleClient({ libDir: '/Users/mac/instantclient_19_8/' });
// } catch (err) {
//   console.error('Whoops!');
//   console.error('err', err);
//   process.exit(1);
// }
// -----------------------------------------------------------------------------

const allowedOrigins = [
  'http://localhost:3000',
  'https://dev.dz9f506970jpa.amplifyapp.com',
  'https://uat.d23i4zmk2kf3y4.amplifyapp.com',
];

const corsOptions = {
  origin(origin, callback) {
    // allow requests with no origin
    // (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    if (allowedOrigins.indexOf(origin) === -1) {
      const msg = 'The CORS policy for this site does not ' + 'allow access from the specified Origin.';
      return callback(new Error(msg), false);
    }

    return callback(null, true);
  },
  credentials: true, // Access-Control-Allow-Credentials: true
  optionSuccessStatus: 200,
};

const app = new App({
  port: process.env.PORT || Number(5000),
  middleWares: [bodyParse.json(), bodyParse.urlencoded({ extended: true }), cors(corsOptions)],
});

/**
 * Cron job that runs every midnight to update bills of patients assigned to a room
 */
const job = new CronJob('00 00 00 * * *', (() => {
  incrementRoomsQuantityBy1();
}));

job.start();

dotenv.config();

app.listen();
