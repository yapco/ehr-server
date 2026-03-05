# EHR-SERVER
This is the Node JS backend server that connects EHR Web App to Oracle Database

## Local installation instructions

### Download and install prerequisites (Windows PC)

1. Download Oracle Instant Client v21.c from this link https://www.oracle.com/ae/database/technologies/instant-client.html
2. Extract the contents to C:\oracle\instantclient_21_c
3. Download and install Microsoft Visual C++ Redistributable from this link https://docs.microsoft.com/en-US/cpp/windows/latest-supported-vc-redist?view=msvc-170

## Run the server

1. Clone github repository: git clone https://github.com/Genesys-PH/EHR-SERVER.git EHR-SERVER
2. Uncomment the try catch block on the upper part of index.js to initialize Oracle Instant Client
3. Go inside the newly created directory: cd EHR-SERVER
4. Run in vscode terminal: npm run start OR node index.js

## Check connection to oracle db
1. Run in vscode terminal: npm run connect

## Updating repository instructions

1. Comment out the try-catch block for oracle client in index.js
2. deploy to your own branch and create a pull request
