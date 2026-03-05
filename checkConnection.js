import oracledb from "oracledb";
// --------------- Uncomment the try catch block when testing locally ----------
// Tell node-oracledb where your Oracle Client libraries
// Reference: https://oracle.github.io/node-oracledb/INSTALL.html#instwin
try {
  oracledb.initOracleClient({ libDir: "C:\\oracle\\instantclient_21_c" });
} catch (err) {
  console.error("Whoops!");
  console.error(err);
  process.exit(1);
}
// -----------------------------------------------------------------------------

// hr schema password
var password = "00000000";
// checkConnection asycn function

const checkConnection = async () => {
  oracledb
    .getConnection({
      user: "admin",
      password,
      connectString: "oracle-58916-0.cloudclusters.net:18832/XE",
    })
    .then((connection) => {
      console.log("connected to database");
      return connection.close();
    })
    .then(() => {
      console.log("connection closed");
    })
    .catch((error) => {
      console.log(error);
    });
};

checkConnection();
