const { app, BrowserWindow } = require('electron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const waitOn = require('wait-on');

let laravelProcess;

const laravelPath = path.join(__dirname, '../laravel-pos-sales-inventory-electron');
const phpPath = path.join(__dirname, '../php/php.exe');
const port = 8000;
const host = '127.0.0.1';
const laravelUrl = `http://${host}:${port}`;

function createWindow() {
//   const win = new BrowserWindow({
//     width: 1200,
//     height: 800,
//   });
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        autoHideMenuBar: true,
    });
  
    win.maximize();

    win.loadURL(laravelUrl);

    // this is for development mode
    // useful for debugging
    // auto open inspect element kapag npm start ang gamit pero hindi mag didisplay kapag naka build
    if (!app.isPackaged) {
        win.webContents.openDevTools();
    }
}

app.whenReady().then(async () => {

    try {
        console.log('App starting...');

        // create per-user database
        const userDataPath = app.getPath('userData');
        const dbPath = path.join(userDataPath, 'database.sqlite');

        if (!fs.existsSync(dbPath)) {
            fs.writeFileSync(dbPath, '');
            console.log('Database created:', dbPath);
        }

        const env = {
            ...process.env,
            DB_DATABASE: dbPath
        };

        // ✅ Run migrations (safe)
        console.log('Running migrations...');
        await new Promise((resolve, reject) => {
            exec(`"${phpPath}" artisan migrate --force`, {
                cwd: laravelPath,
                env: env
            }, (error, stdout, stderr) => {
                console.log(stdout);

                if (error) {
                    console.error('Migration Error:', stderr);
                    reject(error);
                } else {
                    console.log('Migration done');
                    resolve();
                }
            });
        });

        // Start Laravel server
        console.log('Starting Laravel server...');
        laravelProcess = exec(`"${phpPath}" artisan serve --host=${host} --port=${port}`, {
            cwd: laravelPath,
            env: env
        });

        laravelProcess.stdout.on('data', (data) => {
        console.log('Laravel:', data.toString());
        });

        laravelProcess.stderr.on('data', (data) => {
            console.error('Laravel Error:', data.toString());
        });

        // Wait until Laravel is ready
        console.log('Waiting for Laravel...');
        await waitOn({
            resources: [laravelUrl],
            timeout: 30000,
        });

        console.log('Laravel is ready!');
        createWindow();

    } catch (err) {
        console.error('Startup Error:', err);
    }
});

// Clean exit
app.on('window-all-closed', () => {
    if (laravelProcess) laravelProcess.kill();
    if (process.platform !== 'darwin') app.quit();
});